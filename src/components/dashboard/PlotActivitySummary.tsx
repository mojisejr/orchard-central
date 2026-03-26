import type { ActivityInsight } from "@/src/domain/dashboard-brief";

type PlotActivitySummaryProps = {
  watering: ActivityInsight;
  spraying: ActivityInsight;
};

const toneStyles: Record<ActivityInsight["tone"], string> = {
  ok: "border-status-success/40 bg-status-success/10 text-status-success",
  warn: "border-status-warning/40 bg-status-warning/10 text-status-warning",
  alert: "border-status-danger/40 bg-status-danger/10 text-status-danger",
  unknown: "border-border/40 bg-surface-muted/60 text-text-subtle",
};

function ActivityLine({ label, insight }: { label: string; insight: ActivityInsight }) {
  return (
    <li className="rounded-xl border border-border/50 bg-surface/50 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="mt-1 text-sm text-text-muted">วันที่: {insight.dateLabel}</p>
          <p className="text-xs text-text-subtle">ผ่านมา: {insight.daysSinceLabel}</p>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${toneStyles[insight.tone]}`}>
          {insight.icon}
        </span>
      </div>
      <p className="mt-2 text-xs text-text-subtle">{insight.hint}</p>
    </li>
  );
}

export function PlotActivitySummary({ watering, spraying }: PlotActivitySummaryProps) {
  return (
    <section>
      <p className="text-sm font-semibold text-foreground">กิจกรรมล่าสุด</p>
      <ul className="mt-2 space-y-2">
        <ActivityLine label="💧 รดน้ำล่าสุด" insight={watering} />
        <ActivityLine label="🧪 พ่นสารล่าสุด" insight={spraying} />
      </ul>
    </section>
  );
}
