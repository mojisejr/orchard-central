import { listPendingNextActions, listRecentActivityLogs } from "@/app/actions";
import { LiveLogTable } from "@/src/components/dashboard/LiveLogTable";
import { NextActionAlerts } from "@/src/components/dashboard/NextActionAlerts";
import { PlotCard } from "@/src/components/dashboard/PlotCard";
import { listPlotDashboardCards } from "@/src/server/dashboard-brief";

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

export default async function HomePage() {
  const [logResult, pendingResult, plotResult] = await Promise.all([
    listRecentActivityLogs(),
    listPendingNextActions(),
    listPlotDashboardCards(),
  ]);

  const dbNotice = resolveDbNotice([logResult.status, pendingResult.status, plotResult.status]);
  const weatherNotice = plotResult.weatherNotice;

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

      <section className="mt-4 space-y-3">
        {plotResult.cards.map((card) => (
          <PlotCard key={card.plotName} card={card} />
        ))}
      </section>

      <section className="mt-4">
        <NextActionAlerts pendingActions={pendingResult.items} />
      </section>

      <section className="mt-4">
        <LiveLogTable recentLogs={logResult.items} />
      </section>
    </main>
  );
}