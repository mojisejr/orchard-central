import {
  createActivityLogAction,
  createSprayingRecipeAction,
  type ActivityLogListItem,
  listPendingNextActions,
  listRecentActivityLogs,
  listSprayingRecipes,
  markPendingNextActionDoneAction,
  snoozePendingNextActionAction,
} from "@/app/actions";
import { ActivityLoggerForm } from "@/src/components/activity-logger-form";
import { formulaSchema, scaleFormulaByVolume } from "@/src/domain/formula";
import { parsePendingNextActionPayload } from "@/src/domain/pending-next-action";
import { mapChemicalsToFormulaIngredients } from "@/src/domain/recipe";

type HomeProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstQueryValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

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

export default async function Home({ searchParams }: HomeProps) {
  const params = searchParams ? await searchParams : {};
  const search = firstQueryValue(params.q).trim();
  const requestedFormulaId = firstQueryValue(params.formulaId).trim();
  const requestedVolume = Number(firstQueryValue(params.volume) || "200");

  const recipeResult = await listSprayingRecipes(search);
  const logResult = await listRecentActivityLogs();
  const pendingResult = await listPendingNextActions();
  const recipes = recipeResult.items;
  const recentLogs = logResult.items;
  const pendingActions = pendingResult.items;
  const defaultVolume = deriveDefaultVolume(recentLogs);
  const dbStatus = [recipeResult.status, logResult.status, pendingResult.status].includes("ready")
    ? [recipeResult.status, logResult.status, pendingResult.status].find((status) => status !== "ready") ?? "ready"
    : recipeResult.status;

  const dbNotice =
    dbStatus === "db_auth_failed"
      ? "เชื่อมต่อฐานข้อมูลไม่ได้: รหัสผ่านใน DATABASE_URL ไม่ถูกต้อง (Postgres auth failed)"
      : dbStatus === "missing_env"
        ? "ยังไม่ได้ตั้งค่า DATABASE_URL จึงใช้งานโหมดอ่าน/เขียนฐานข้อมูลไม่ได้"
        : dbStatus === "db_query_failed"
          ? "ฐานข้อมูลตอบกลับผิดพลาด กรุณาตรวจสอบ DB endpoint/สิทธิ์/เครือข่าย"
          : null;

  const selectedRecipe =
    recipes.find((recipe) => recipe.id === requestedFormulaId) ??
    recipes[0] ??
    null;

  const selectedFormula = selectedRecipe
    ? (() => {
        const ingredients = mapChemicalsToFormulaIngredients(selectedRecipe.chemicals);

        if (ingredients.length === 0) {
          return null;
        }

        return formulaSchema.parse({
          id: selectedRecipe.id,
          name: selectedRecipe.name,
          baseVolumeLiters: 200,
          ingredients,
        });
      })()
    : null;

  const previewVolume = Number.isFinite(requestedVolume) && requestedVolume > 0 ? requestedVolume : 200;
  const previewScaledIngredients = selectedFormula
    ? scaleFormulaByVolume(selectedFormula, previewVolume)
    : [];

  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-[var(--radius-card)] p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Phase 1: Digital Notebook</h1>
        <p className="mt-2 text-sm text-text-muted">
          Smart Form + Formula Registry + Live Log Table พร้อมต่อ backend เดียวกับ Oracle Ranger
        </p>
        {dbNotice && (
          <p className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
            {dbNotice}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4" aria-label="Next action alerts">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Next Action Alerts</p>
          <span className="rounded-full border border-status-warning/30 bg-status-warning/10 px-2 py-0.5 text-xs text-status-warning">
            {pendingActions.length} pending
          </span>
        </div>

        {pendingActions.length === 0 ? (
          <p className="mt-3 rounded-lg border border-status-success/30 bg-status-success/10 px-3 py-2 text-sm text-status-success">
            วันนี้ไม่มีงานติดตามที่ถึงเวลา 🎉
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {pendingActions.map((log) => {
              const nextAction = parsePendingNextActionPayload(log.nextAction);

              if (!nextAction) {
                return null;
              }

              return (
                <li key={log.id} className="rounded-lg border bg-surface p-3">
                  <p className="text-sm font-medium">{nextAction.message}</p>
                  <p className="mt-1 text-xs text-text-subtle">
                    แปลง: {log.plotName} • ประเภท: {nextAction.type} • แจ้งเตือน: {nextAction.trigger_date}
                    {nextAction.due_date ? ` • กำหนด: ${nextAction.due_date}` : ""}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <form action={markPendingNextActionDoneAction}>
                      <input type="hidden" name="logId" value={log.id} />
                      <button type="submit" className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
                        Mark Done
                      </button>
                    </form>

                    <form action={snoozePendingNextActionAction}>
                      <input type="hidden" name="logId" value={log.id} />
                      <input type="hidden" name="days" value="1" />
                      <button type="submit" className="rounded-lg border px-3 py-1.5 text-xs font-medium text-text-muted">
                        Snooze +1 วัน
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4">
        <p className="text-sm font-medium">Formula Registry (Base 200L)</p>
        <form className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3" method="get">
          <input
            name="q"
            defaultValue={search}
            className="rounded-lg border bg-surface px-3 py-2 text-sm"
            placeholder="ค้นหาสูตร: ชื่อยา/โรค/โน้ต"
          />
          <input
            name="formulaId"
            defaultValue={selectedRecipe?.id ?? ""}
            className="rounded-lg border bg-surface px-3 py-2 text-sm"
            placeholder="ใส่ Formula ID เพื่อพรีวิว"
          />
          <input
            name="volume"
            defaultValue={String(previewVolume)}
            className="rounded-lg border bg-surface px-3 py-2 text-sm"
            placeholder="Volume (L)"
          />
          <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground sm:col-span-3">
            รีเฟรชรายการ + พรีวิวสูตร
          </button>
        </form>

        <form action={createSprayingRecipeAction} className="mt-4 rounded-xl border bg-surface p-3">
          <p className="text-sm font-medium">เพิ่มสูตรพ่นยา (Catalog)</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input name="name" required className="rounded-lg border bg-surface px-3 py-2 text-sm" placeholder="ชื่อสูตร" />
            <input name="objective" className="rounded-lg border bg-surface px-3 py-2 text-sm" placeholder="เป้าหมาย/การใช้งาน" />
            <input name="tags" className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2" placeholder="tags คั่นด้วย comma เช่น #ไฟท็อป,#รา" />
            <textarea
              name="ingredients"
              required
              rows={3}
              className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2"
              placeholder={"ingredients ต่อบรรทัด: ชื่อ|ปริมาณ|หน่วย\nฟอสอีทิล|100|ml"}
            />
            <input name="note" className="rounded-lg border bg-surface px-3 py-2 text-sm sm:col-span-2" placeholder="หมายเหตุ" />
          </div>
          <button type="submit" className="mt-3 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            บันทึกสูตรใหม่
          </button>
        </form>

        <div className="mt-4 space-y-2 text-sm">
          <p className="text-sm text-text-muted">
            สูตรที่เลือก: {selectedFormula ? selectedFormula.name : "ยังไม่มีสูตรในระบบ"}
          </p>
          {selectedFormula ? (
            <ul className="space-y-2">
              {previewScaledIngredients.map((ingredient) => (
                <li key={ingredient.name} className="flex items-center justify-between rounded-lg border p-2">
                  <span>{ingredient.name}</span>
                  <span className="numeric text-text-subtle">
                    {ingredient.amount} {ingredient.unit} / {previewVolume}L
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border p-3 text-text-subtle">ยังไม่มีสูตร active ในฐานข้อมูล</p>
          )}
        </div>

        {recipes.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-text-subtle">
                  <th className="pb-2">Name</th>
                  <th className="pb-2">Objective</th>
                  <th className="pb-2">Type</th>
                  <th className="pb-2">Used</th>
                  <th className="pb-2">Updated</th>
                </tr>
              </thead>
              <tbody>
                {recipes.map((recipe) => (
                  <tr key={recipe.id} className="border-t">
                    <td className="py-2">{recipe.name}</td>
                    <td className="py-2">{recipe.description ?? "-"}</td>
                    <td className="py-2">{recipe.recipeType ?? "-"}</td>
                    <td className="py-2 numeric">{recipe.timesUsed}</td>
                    <td className="py-2 numeric">{recipe.updatedAt?.toLocaleString("th-TH") ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4">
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

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4">
        <p className="text-sm font-medium">Live Log Table</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-text-subtle">
                <th className="pb-2">Action</th>
                <th className="pb-2">Formula</th>
                <th className="pb-2">Plot</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Created</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.length === 0 ? (
                <tr className="border-t">
                  <td colSpan={5} className="py-3 text-text-subtle">
                    ยังไม่มีข้อมูลล่าสุด
                  </td>
                </tr>
              ) : (
                recentLogs.map((log) => {
                  const details = (log.details ?? {}) as {
                    formula_name?: string;
                    plot_slug?: string;
                  };

                  return (
                    <tr key={log.id} className="border-t">
                      <td className="py-2 uppercase">{log.activityType}</td>
                      <td className="py-2">{details.formula_name ?? "-"}</td>
                      <td className="py-2">{log.plotName}</td>
                      <td className="py-2">active</td>
                      <td className="py-2 numeric">{log.createdAt?.toLocaleString("th-TH") ?? "-"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <nav
        aria-label="Bottom navigation"
        className="frosted-surface fixed inset-x-0 bottom-0 mx-auto flex h-[var(--space-nav-height)] w-full max-w-md items-center justify-around px-2"
      >
        <button type="button" className="rounded-lg px-3 text-sm text-foreground">
          Home
        </button>
        <button type="button" className="rounded-lg px-3 text-sm text-text-muted">
          Logger
        </button>
        <button type="button" className="rounded-lg px-3 text-sm text-text-muted">
          Weather
        </button>
        <button type="button" className="rounded-lg px-3 text-sm text-text-muted">
          Diary
        </button>
      </nav>
    </main>
  );
}
