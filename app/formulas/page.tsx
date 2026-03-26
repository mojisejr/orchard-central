import { listSprayingRecipes } from "@/app/actions";
import { FormulaRegistry } from "@/src/components/formulas/FormulaRegistry";
import { formulaSchema, scaleFormulaByVolume } from "@/src/domain/formula";
import { mapChemicalsToFormulaIngredients } from "@/src/domain/recipe";

type FormulaPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstQueryValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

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

export default async function FormulasPage({ searchParams }: FormulaPageProps) {
  const params = searchParams ? await searchParams : {};
  const search = firstQueryValue(params.q).trim();
  const requestedFormulaId = firstQueryValue(params.formulaId).trim();
  const requestedVolume = Number(firstQueryValue(params.volume) || "200");

  const recipeResult = await listSprayingRecipes(search);
  const recipes = recipeResult.items;
  const dbNotice = resolveDbNotice(recipeResult.status);

  const selectedRecipe = recipes.find((recipe) => recipe.id === requestedFormulaId) ?? recipes[0] ?? null;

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
  const previewScaledIngredients = selectedFormula ? scaleFormulaByVolume(selectedFormula, previewVolume) : [];

  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-card p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Formula Registry</h1>
        <p className="mt-2 text-sm text-text-muted">ค้นหา/จัดการสูตร และคำนวณ scale ตามปริมาณน้ำ</p>
        {dbNotice && (
          <p className="mt-3 rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
            {dbNotice}
          </p>
        )}
      </section>

      <section className="mt-4">
        <FormulaRegistry
          search={search}
          previewVolume={previewVolume}
          selectedRecipeId={selectedRecipe?.id ?? ""}
          recipes={recipes}
          selectedFormula={selectedFormula}
          previewScaledIngredients={previewScaledIngredients}
        />
      </section>
    </main>
  );
}