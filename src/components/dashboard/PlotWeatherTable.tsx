import type { WeatherInsightDay } from "@/src/domain/dashboard-brief";

type PlotWeatherTableProps = {
  days: WeatherInsightDay[];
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

export function PlotWeatherTable({ days }: PlotWeatherTableProps) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">🌤️ พยากรณ์ 7 วัน</p>
        <p className="text-xs text-text-subtle">Rolling window ล่าสุด</p>
      </div>

      {days.length === 0 ? (
        <p className="mt-2 rounded-xl border border-border/50 bg-surface/50 p-3 text-xs text-text-subtle">
          ยังไม่มีข้อมูล `weather_forecast` สำหรับช่วง 7 วันข้างหน้า
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border border-border/50 bg-surface/50">
          <table className="min-w-full border-collapse text-xs">
            <thead className="bg-surface-muted/70 text-text-subtle">
              <tr>
                <th className="px-3 py-2 text-left font-medium">วัน</th>
                <th className="px-3 py-2 text-left font-medium">อากาศ</th>
                <th className="px-3 py-2 text-left font-medium">อุณหภูมิ</th>
                <th className="px-3 py-2 text-left font-medium">ฝน</th>
                <th className="px-3 py-2 text-left font-medium">ลม</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date.toISOString()} className="border-t border-border/40">
                  <td className="px-3 py-2 text-foreground">{day.dateLabel}</td>
                  <td className="px-3 py-2 text-text-muted">{day.condition}</td>
                  <td className="px-3 py-2 text-text-muted">{formatTemp(day.tempMaxC, day.tempMinC)}</td>
                  <td className="px-3 py-2 text-text-muted">{day.rainMm !== null ? `${day.rainMm.toFixed(1)} mm` : "-"}</td>
                  <td className="px-3 py-2 text-text-muted">{day.windKph !== null ? `${day.windKph.toFixed(1)} km/h` : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
