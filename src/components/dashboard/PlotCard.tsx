import { EvaporationGraph } from "@/src/components/dashboard/EvaporationGraph";
import { PlotActivitySummary } from "@/src/components/dashboard/PlotActivitySummary";
import { PlotWeatherTable } from "@/src/components/dashboard/PlotWeatherTable";
import type { PlotDashboardCard } from "@/src/server/dashboard-brief";

type PlotCardProps = {
  card: PlotDashboardCard;
};

export function PlotCard({ card }: PlotCardProps) {
  return (
    <article className="frosted-surface rounded-card border border-white/10 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-text-subtle">Plot Brief</p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">{card.plotName}</h2>
        </div>
      </div>

      <div className="space-y-4">
        <PlotActivitySummary watering={card.watering} spraying={card.spraying} />
        <PlotWeatherTable
          days={card.weatherDays}
          weatherStatus={card.weatherWindowStatus}
          weatherNotice={card.weatherWindowNotice}
        />
        <EvaporationGraph days={card.weatherDays} summary={card.drynessSummary} />
      </div>
    </article>
  );
}
