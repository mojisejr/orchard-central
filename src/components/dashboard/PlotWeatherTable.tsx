import type { WeatherInsightDay } from "@/src/domain/dashboard-brief";
import type { WeatherDataStatus } from "@/src/server/weather/contracts";

type PlotWeatherTableProps = {
  days: WeatherInsightDay[];
  weatherStatus: WeatherDataStatus;
  weatherNotice: string | null;
};

function formatTemp(max: number | null, min: number | null) {
  if (max === null && min === null) {
    return "-";
  }

  if (max !== null && min !== null) {
    return `${Math.round(max)}° / ${Math.round(min)}°`;
  }

  return `${Math.round(max ?? min ?? 0)}°`;
}

function formatSolar(solarRadiationWm2: number | null) {
  if (solarRadiationWm2 === null) {
    return "-";
  }

  return `${solarRadiationWm2.toFixed(1)} W/m2`;
}

function formatTrend(trend: "up" | "down" | "flat" | "insufficient") {
  if (trend === "up") {
    return "ฝนเพิ่ม";
  }

  if (trend === "down") {
    return "ฝนลด";
  }

  if (trend === "flat") {
    return "คงที่";
  }

  return "ข้อมูลยังน้อย";
}

function formatConfidenceBand(band: "high" | "medium" | "low" | "insufficient") {
  if (band === "high") {
    return "สูง";
  }

  if (band === "medium") {
    return "กลาง";
  }

  if (band === "low") {
    return "ต่ำ";
  }

  return "จำกัด";
}

function resolveConfidenceClass(band: "high" | "medium" | "low" | "insufficient") {
  if (band === "high") {
    return "border-emerald-300/40 bg-emerald-500/10 text-emerald-100";
  }

  if (band === "medium") {
    return "border-amber-300/40 bg-amber-500/10 text-amber-100";
  }

  if (band === "low") {
    return "border-rose-300/40 bg-rose-500/10 text-rose-100";
  }

  return "border-border/50 bg-surface-muted/60 text-text-subtle";
}

function formatStability(day: WeatherInsightDay) {
  const deltaText = day.deltaMmRun !== null ? `Δ${day.deltaMmRun.toFixed(1)}mm` : "Δ-";
  const volText = day.volatility3Run !== null ? `vol ${day.volatility3Run.toFixed(1)}` : "vol -";
  const flipText = day.flipFlag ? "flip" : "stable";
  return `${deltaText} | ${volText} | ${formatTrend(day.trend3Run)} | ${flipText}`;
}

function resolveEmptyStateMessage(status: WeatherDataStatus, notice: string | null) {
  if (status === "no_current_window") {
    return "ยังไม่มีข้อมูลพยากรณ์ที่อยู่ในช่วงวันปัจจุบันถึงอีก 6 วัน";
  }

  if (status === "no_data") {
    return "ยังไม่มีข้อมูลพยากรณ์ในฐานข้อมูล";
  }

  if (status === "schema_mismatch") {
    return notice ?? "ข้อมูลพยากรณ์มีอยู่แต่รูปแบบไม่ตรง schema ปัจจุบัน";
  }

  if (status !== "ready") {
    return notice ?? "ยังไม่สามารถดึงข้อมูลพยากรณ์จากฐานข้อมูลได้";
  }

  return "ยังไม่มีข้อมูล `weather_forecasts` สำหรับช่วง 7 วันข้างหน้า";
}

export function PlotWeatherTable({ days, weatherStatus, weatherNotice }: PlotWeatherTableProps) {
  const emptyMessage = resolveEmptyStateMessage(weatherStatus, weatherNotice);

  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">🌤️ พยากรณ์ 7 วัน</p>
        <p className="text-xs text-text-subtle">Current window (วันนี้ + 6 วัน)</p>
      </div>

      {days.length === 0 ? (
        <p className="mt-2 rounded-xl border border-border/50 bg-surface/50 p-3 text-xs text-text-subtle">
          {emptyMessage}
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border border-border/50 bg-surface/50">
          <table className="min-w-full border-collapse text-xs">
            <thead className="bg-surface-muted/70 text-text-subtle">
              <tr>
                <th className="px-3 py-2 text-left font-medium">วัน</th>
                <th className="px-3 py-2 text-left font-medium">อุณหภูมิ</th>
                <th className="px-3 py-2 text-left font-medium">ฝน</th>
                <th className="px-3 py-2 text-left font-medium">ความมั่นใจฝน</th>
                <th className="px-3 py-2 text-left font-medium">เสถียรภาพรัน</th>
                <th className="px-3 py-2 text-left font-medium">ลม</th>
                <th className="px-3 py-2 text-left font-medium">แสงอาทิตย์</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date.toISOString()} className="border-t border-border/40">
                  <td className="px-3 py-2 text-foreground">{day.dateLabel}</td>
                  <td className="px-3 py-2 text-text-muted">{formatTemp(day.tempMaxC, day.tempMinC)}</td>
                  <td className="px-3 py-2 text-text-muted">{day.rainMm !== null ? `${day.rainMm.toFixed(1)} mm` : "-"}</td>
                  <td className="px-3 py-2 text-text-muted">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${resolveConfidenceClass(day.confidenceBand)}`}>
                      {day.rainConfidencePct.toFixed(0)}% ({formatConfidenceBand(day.confidenceBand)})
                    </span>
                  </td>
                  <td className="px-3 py-2 text-text-muted" title={day.confidenceRationale}>
                    {formatStability(day)}
                  </td>
                  <td className="px-3 py-2 text-text-muted">{day.windKph !== null ? `${day.windKph.toFixed(1)} km/h` : "-"}</td>
                  <td className="px-3 py-2 text-text-muted">{formatSolar(day.solarRadiationWm2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
