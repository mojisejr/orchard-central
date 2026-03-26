import type { ActivityLogListItem } from "@/app/actions";
import { listPendingNextActions, listRecentActivityLogs } from "@/app/actions";
import { NextActionAlerts } from "@/src/components/dashboard/NextActionAlerts";
import { PlotCard } from "@/src/components/dashboard/PlotCard";
import { listPlotDashboardCards, resolveCanonicalPlotName } from "@/src/server/dashboard-brief";

function buildPlotAnchorId(index: number) {
  return `plot-${index + 1}`;
}

function resolveDbNotice(statuses: string[]) {
  const dbStatus = statuses.find((status) => status !== "ready") ?? "ready";

  if (dbStatus === "db_auth_failed") {
    return "เชื่อมต่อฐานข้อมูลไม่ได้: รหัสผ่านใน DATABASE_URL ไม่ถูกต้อง (Postgres auth failed)";
  }

  if (dbStatus === "missing_env") {
    return "ยังไม่ได้ตั้งค่า DATABASE_URL จึงใช้งานโหมดอ่าน/เขียนฐานข้อมูลไม่ได้";
  }

  if (dbStatus === "db_query_failed") {
    return "ฐานข้อมูลตอบกลับผิดพลาด กรุณาตรวจสอบ DB endpoint/สิทธิ์/เครือข่าย";
  }

  return null;
}

export function groupLogsByPlot(recentLogs: ActivityLogListItem[], plotNames: string[]) {
  const grouped = new Map<string, ActivityLogListItem[]>();

  for (const plotName of plotNames) {
    grouped.set(plotName, []);
  }

  for (const log of recentLogs) {
    const canonicalPlot = resolveCanonicalPlotName(log.plotName) ?? log.plotName;

    if (!grouped.has(canonicalPlot)) {
      continue;
    }

    grouped.get(canonicalPlot)?.push(log);
  }

  for (const logs of grouped.values()) {
    logs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  return grouped;
}

export default async function HomePage() {
  const [logResult, pendingResult, plotResult] = await Promise.all([
    listRecentActivityLogs(),
    listPendingNextActions(),
    listPlotDashboardCards(),
  ]);

  const dbNotice = resolveDbNotice([logResult.status, pendingResult.status, plotResult.status]);
  const weatherNotice = plotResult.weatherNotice;
  const logsByPlot = groupLogsByPlot(
    logResult.items,
    plotResult.cards.map((card) => card.plotName),
  );
  const plotSections = plotResult.cards.map((card, index) => ({
    card,
    anchorId: buildPlotAnchorId(index),
  }));

  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-card p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-2 text-sm text-text-muted">
          Plot-Centric Morning Brief: กิจกรรมล่าสุด + พยากรณ์ 7 วัน + กราฟการระเหยน้ำรายแปลง
        </p>
        {dbNotice && (
          <p className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
            {dbNotice}
          </p>
        )}
        {weatherNotice && (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            หมายเหตุพยากรณ์อากาศ: {weatherNotice}
          </p>
        )}
      </section>

      <section className="mt-4">
        <NextActionAlerts pendingActions={pendingResult.items} />
      </section>

      <section className="sticky top-2 z-20 mt-4 rounded-card border border-border-subtle bg-surface-raised/95 p-3 backdrop-blur">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-subtle">Plot Navigator</p>
          <p className="text-xs text-text-subtle">เลือกสวนเพื่อเลื่อนไปยัง Plot Brief ได้ทันที</p>
        </div>
        <div className="overflow-x-auto">
          <div className="flex min-w-max gap-2">
            {plotSections.map(({ card, anchorId }) => (
              <a
                key={card.plotName}
                href={`#${anchorId}`}
                className="rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs text-text-muted transition-colors hover:bg-hover hover:text-primary"
              >
                {card.plotName}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-4 space-y-3">
        {plotSections.map(({ card, anchorId }, index) => (
          <PlotCard
            key={card.plotName}
            card={card}
            anchorId={anchorId}
            defaultOpen={index === 0}
            recentLogs={logsByPlot.get(card.plotName) ?? []}
          />
        ))}
      </section>
    </main>
  );
}