import { listRecentActivityLogs } from "@/app/actions";
import { LiveLogTable } from "@/src/components/dashboard/LiveLogTable";

function resolveDbNotice(status: string) {
  if (status === "db_auth_failed") {
    return "เชื่อมต่อฐานข้อมูลไม่ได้: รหัสผ่านใน DATABASE_URL ไม่ถูกต้อง (Postgres auth failed)";
  }

  if (status === "missing_env") {
    return "ยังไม่ได้ตั้งค่า DATABASE_URL จึงใช้งานโหมดอ่าน/เขียนฐานข้อมูลไม่ได้";
  }

  if (status === "db_query_failed") {
    return "ฐานข้อมูลตอบกลับผิดพลาด กรุณาตรวจสอบ DB endpoint/สิทธิ์/เครือข่าย";
  }

  return null;
}

export default async function LogsPage() {
  const logResult = await listRecentActivityLogs();
  const dbNotice = resolveDbNotice(logResult.status);

  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-card p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Activity Logs</h1>
        <p className="mt-2 text-sm text-text-muted">ดูบันทึกล่าสุดจากทุกกิจกรรมในสวน</p>
        {dbNotice && (
          <p className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
            {dbNotice}
          </p>
        )}
      </section>

      <section className="mt-4">
        <LiveLogTable recentLogs={logResult.items} />
      </section>
    </main>
  );
}