import type { ActivityLogListItem } from "@/app/actions";
import { EvaporationGraph } from "@/src/components/dashboard/EvaporationGraph";
import { LiveLogTable } from "@/src/components/dashboard/LiveLogTable";
import { PlotActivitySummary } from "@/src/components/dashboard/PlotActivitySummary";
import { PlotWeatherTable } from "@/src/components/dashboard/PlotWeatherTable";
import type { PlotDashboardCard } from "@/src/server/dashboard-brief";

type PlotCardProps = {
  card: PlotDashboardCard;
  anchorId?: string;
  defaultOpen?: boolean;
  recentLogs?: ActivityLogListItem[];
};

export function PlotCard({ card, anchorId, defaultOpen = false, recentLogs = [] }: PlotCardProps) {
  return (
    <article id={anchorId} className="frosted-surface scroll-mt-28 rounded-card border border-white/10 p-4">
      <details open={defaultOpen}>
        <summary className="mb-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-text-subtle">Plot Brief</p>
              <h2 className="mt-1 text-lg font-semibold text-foreground">{card.plotName}</h2>
            </div>
            <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[11px] text-text-subtle">
              ย่อ/ขยาย
            </span>
          </div>
        </summary>

        <div className="space-y-4">
          <PlotActivitySummary watering={card.watering} spraying={card.spraying} />
          <PlotWeatherTable
            days={card.weatherDays}
            weatherStatus={card.weatherWindowStatus}
            weatherNotice={card.weatherWindowNotice}
          />
          <EvaporationGraph days={card.weatherDays} summary={card.drynessSummary} />
          <LiveLogTable recentLogs={recentLogs} plotName={card.plotName} title="Live Feed" />
        </div>
      </details>
    </article>
  );
}
