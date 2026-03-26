import {
  createActivityLogAction,
  listRecentActivityLogs,
  listSprayingRecipes,
  type ActivityLogListItem,
} from "@/app/actions";
import { ActivityLoggerForm } from "@/src/components/activity-logger-form";

function deriveDefaultVolume(recentLogs: ActivityLogListItem[]) {
  const fallback = 200;

  for (const log of recentLogs) {
    if (!log?.details || typeof log.details !== "object") {
      continue;
    }

    const details = log.details as {
      actual_usage?: unknown;
      volume?: unknown;
    };

    if (typeof details.actual_usage === "number" && Number.isFinite(details.actual_usage) && details.actual_usage > 0) {
      return details.actual_usage;
    }

    if (typeof details.volume === "string") {
      const matched = details.volume.match(/[0-9]+(?:\.[0-9]+)?/);
      const parsed = matched ? Number(matched[0]) : Number.NaN;

      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }

  return fallback;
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

export default async function AddPage() {
  const [recipeResult, logResult] = await Promise.all([
    listSprayingRecipes(""),
    listRecentActivityLogs(),
  ]);

  const recipes = recipeResult.items;
  const defaultVolume = deriveDefaultVolume(logResult.items);
  const dbNotice = resolveDbNotice([recipeResult.status, logResult.status]);

  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-card p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Quick Log</h1>
        <p className="mt-2 text-sm text-text-muted">บันทึกกิจกรรมสวนแบบเร็ว พร้อม Next Action Protocol</p>
        {dbNotice && (
          <p className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
            {dbNotice}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-card border bg-surface-raised p-4">
        <p className="text-sm font-medium">Smart Activity Logger (MVP)</p>
        <ActivityLoggerForm
          action={createActivityLogAction}
          defaultVolume={defaultVolume}
          recipes={recipes.map((recipe) => ({
            id: recipe.id,
            name: recipe.name,
            recipeType: recipe.recipeType,
          }))}
        />
      </section>
    </main>
  );
}