import type { WeatherInsightDay } from "@/src/domain/dashboard-brief";

type EvaporationGraphProps = {
  days: WeatherInsightDay[];
  summary: string;
};

function getVpdHeight(vpd: number | null) {
  if (vpd === null) {
    return 10;
  }

  return Math.min(100, Math.max(10, Math.round((vpd / 2.2) * 100)));
}

function getWindHeight(wind: number | null) {
  if (wind === null) {
    return 10;
  }

  return Math.min(100, Math.max(10, Math.round((wind / 35) * 100)));
}

function getBandText(band: WeatherInsightDay["evaporationBand"]) {
  if (band === "very-fast") {
    return "แห้งไวมาก";
  }

  if (band === "fast") {
    return "แห้งไว";
  }

  if (band === "medium") {
    return "แห้งปานกลาง";
  }

  return "แห้งช้า";
}

export function EvaporationGraph({ days, summary }: EvaporationGraphProps) {
  return (
    <section>
      <p className="text-sm font-semibold text-foreground">🌬️ การระเหยน้ำ (VPD + ลม)</p>
      {days.length === 0 ? (
        <p className="mt-2 rounded-xl border border-border/50 bg-surface/50 p-3 text-xs text-text-subtle">
          ไม่มีข้อมูล VPD สำหรับการวิเคราะห์อัตราการแห้ง
        </p>
      ) : (
        <div className="mt-2 rounded-xl border border-border/50 bg-surface/50 p-3">
          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => {
              const vpdHeight = getVpdHeight(day.vpdKpa);
              const windHeight = getWindHeight(day.windKph);

              return (
                <div key={day.date.toISOString()} className="flex flex-col items-center gap-1">
                  <div className="flex h-20 items-end gap-1">
                    <div className="w-2 rounded-sm bg-status-danger/80" style={{ height: `${vpdHeight}%` }} />
                    <div className="w-2 rounded-sm bg-status-info/80" style={{ height: `${windHeight}%` }} />
                  </div>
                  <p className="numeric text-[10px] text-text-subtle">{day.date.getDate()}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-text-subtle">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-status-danger/80" /> VPD
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-status-info/80" /> ลม
            </span>
          </div>
          <p className="mt-2 text-xs text-text-muted">{summary}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {days.map((day) => (
              <span
                key={`${day.date.toISOString()}-band`}
                className="rounded-full border border-border/50 bg-surface-muted/60 px-2 py-0.5 text-[10px] text-text-subtle"
              >
                {day.dateLabel}: {getBandText(day.evaporationBand)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
