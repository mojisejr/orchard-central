import { listRecentActivityLogs } from "@/app/actions";
import { LiveLogTable } from "@/src/components/dashboard/LiveLogTable";
import { DASHBOARD_PLOTS } from "@/src/server/dashboard-brief";
import {
  buildActiveFilterSummary,
  hasActiveLogFilters,
  normalizeLogsPageFilters,
  toRecentActivityLogParams,
  type LogsPageSearchParams,
} from "@/src/domain/logs-filters";

type LogsPageProps = {
  searchParams?: Promise<LogsPageSearchParams>;
};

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

export default async function LogsPage({ searchParams }: LogsPageProps) {
  const params = searchParams ? await searchParams : {};
  const filters = normalizeLogsPageFilters(params);
  const logResult = await listRecentActivityLogs(toRecentActivityLogParams(filters));
  const dbNotice = resolveDbNotice(logResult.status);
  const activeFilterSummary = buildActiveFilterSummary(filters);
  const hasActiveFilters = hasActiveLogFilters(filters);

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

      <section className="mt-4 rounded-card border border-border-subtle bg-surface-raised p-4">
        <form action="/logs" method="get" className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            สวน
            <select
              name="plotName"
              defaultValue={filters.plotName}
              className="rounded-lg border border-border-subtle bg-surface px-2 py-2 text-sm text-foreground"
            >
              <option value="">ทุกสวน</option>
              {DASHBOARD_PLOTS.map((plotName) => (
                <option key={plotName} value={plotName}>
                  {plotName}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            การเรียง
            <select
              name="sort"
              defaultValue={filters.sort}
              className="rounded-lg border border-border-subtle bg-surface px-2 py-2 text-sm text-foreground"
            >
              <option value="desc">ใหม่ -&gt; เก่า</option>
              <option value="asc">เก่า -&gt; ใหม่</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            วันที่เริ่มต้น
            <input
              type="date"
              name="dateStart"
              defaultValue={filters.dateStart}
              className="rounded-lg border border-border-subtle bg-surface px-2 py-2 text-sm text-foreground"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            วันที่สิ้นสุด
            <input
              type="date"
              name="dateEnd"
              defaultValue={filters.dateEnd}
              className="rounded-lg border border-border-subtle bg-surface px-2 py-2 text-sm text-foreground"
            />
          </label>

          <div className="flex items-end gap-2 lg:col-span-4">
            <button
              type="submit"
              className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-foreground hover:bg-hover"
            >
              ใช้ตัวกรอง
            </button>
            <a
              href="/logs"
              className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-muted hover:bg-hover"
            >
              ล้างตัวกรอง
            </a>
          </div>
        </form>
      </section>

      <section className="mt-4">
        <div className="mb-2 rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-xs text-text-subtle">
          <p>ตัวกรองปัจจุบัน: {activeFilterSummary.join(" | ")}</p>
          <p className="mt-1">ผลลัพธ์: {logResult.items.length} รายการ</p>
        </div>
        {hasActiveFilters && logResult.items.length === 0 ? (
          <p className="mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            ไม่พบกิจกรรมตามตัวกรองที่เลือก ลองเปลี่ยนช่วงวันที่หรือเลือกทุกสวน
          </p>
        ) : null}
        <LiveLogTable recentLogs={logResult.items} />
      </section>
    </main>
  );
}