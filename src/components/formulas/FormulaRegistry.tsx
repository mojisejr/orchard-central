import { createSprayingRecipeAction } from "@/app/actions";
import type { SprayingRecipeListItem } from "@/app/actions";
import type { Formula, FormulaIngredient } from "@/src/domain/formula";

type FormulaRegistryProps = {
  search: string;
  previewVolume: number;
  selectedRecipeId: string;
  recipes: SprayingRecipeListItem[];
  selectedFormula: Formula | null;
  previewScaledIngredients: FormulaIngredient[];
};

export function FormulaRegistry({ 
  search, 
  previewVolume, 
  selectedRecipeId, 
  recipes, 
  selectedFormula, 
  previewScaledIngredients 
}: FormulaRegistryProps) {
  return (
    <section className="rounded-card border border-border-subtle bg-surface-raised p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted mb-3">Formula Engine (Base 200L)</h2>
      
      {/* Search / Preview Control Form */}
      <form className="grid grid-cols-1 gap-3 sm:grid-cols-3 mb-6" method="get">
        <input
          name="q"
          defaultValue={search}
          className="rounded-card border border-border-subtle bg-surface px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
          placeholder="ค้นหาสูตร: ชื่อยา/โรค..."
        />
        <input
          name="formulaId"
          defaultValue={selectedRecipeId}
          className="rounded-card border border-border-subtle bg-surface px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
          placeholder="ID เพื่อพรีวิว"
        />
        <input
          name="volume"
          defaultValue={String(previewVolume)}
          className="numeric rounded-card border border-border-subtle bg-surface px-4 py-2.5 text-sm focus:border-primary focus:ring-1 focus:ring-primary transition-all outline-none"
          placeholder="Volume (L)"
        />
        <button type="submit" className="rounded-card bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground sm:col-span-3 hover:opacity-90 transition-opacity flex items-center justify-center gap-2">
          รีเฟรชรายการ + พรีวิวสูตร
        </button>
      </form>

      {/* Preview Section */}
      <div className="mb-6 space-y-3 bg-surface border border-border-subtle rounded-card p-4">
        <h3 className="text-sm font-medium text-text-muted flex items-center justify-between">
          <span>พรีวิวสูตรที่เลือก</span>
          <span className="text-primary">{selectedFormula ? selectedFormula.name : "ยังไม่มีสูตร"}</span>
        </h3>
        {selectedFormula ? (
          <ul className="space-y-2 mt-2">
            {previewScaledIngredients.map((ingredient) => (
              <li key={ingredient.name} className="flex items-center justify-between rounded-md border border-border-subtle p-2 bg-surface-raised">
                <span className="font-medium">{ingredient.name}</span>
                <span className="numeric text-primary bg-primary/10 px-2 py-0.5 rounded text-sm font-medium">
                  {ingredient.amount} {ingredient.unit} <span className="text-text-subtle text-xs font-normal">/ {previewVolume}L</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-subtle text-center py-4 border border-dashed border-border-subtle rounded-md">
            ระบุ ID ด้านบนเพื่อคำนวณส่วนผสม
          </p>
        )}
      </div>

      {/* Create New Formula Form */}
      <form action={createSprayingRecipeAction} className="rounded-card border border-border-subtle bg-surface p-4 mb-6">
        <h3 className="text-sm font-medium mb-3">เพิ่มสูตรพ่นยาใหม่</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input name="name" required className="rounded-card border border-border-subtle bg-surface-raised px-3 py-2 text-sm outline-none focus:border-primary" placeholder="ชื่อสูตร" />
          <input name="objective" className="rounded-card border border-border-subtle bg-surface-raised px-3 py-2 text-sm outline-none focus:border-primary" placeholder="เป้าหมาย/การใช้งาน" />
          <input name="tags" className="rounded-card border border-border-subtle bg-surface-raised px-3 py-2 text-sm outline-none focus:border-primary sm:col-span-2" placeholder="tags (เช่น #ไฟท็อป, #บำรุงใบ)" />
          <textarea
            name="ingredients"
            required
            rows={3}
            className="rounded-card border border-border-subtle bg-surface-raised px-3 py-2 text-sm outline-none focus:border-primary sm:col-span-2 resize-none"
            placeholder={"ส่วนผสม (บรรทัดละ 1 ตัว) รูปแบบ: ชื่อ|ปริมาณ|หน่วย\nเช่น:\nฟอสอีทิล|100|ml\nปุ๋ยเกล็ด|50|g"}
          />
          <input name="note" className="rounded-card border border-border-subtle bg-surface-raised px-3 py-2 text-sm outline-none focus:border-primary sm:col-span-2" placeholder="หมายเหตุเพิ่มเติม" />
        </div>
        <button type="submit" className="mt-4 w-full rounded-card border border-primary text-primary hover:bg-primary/10 px-4 py-2 text-sm font-semibold transition-colors">
          บันทึกลง Database
        </button>
      </form>

      {/* Catalog Table */}
      {recipes.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-text-subtle border-b border-border-subtle">
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Objective</th>
                <th className="pb-2 font-medium">Type</th>
                <th className="pb-2 font-medium">Used</th>
                <th className="pb-2 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {recipes.map((recipe) => (
                <tr key={recipe.id} className="transition-colors hover:bg-hover">
                  <td className="py-3 font-medium text-primary">{recipe.name}</td>
                  <td className="py-3 text-text-subtle">{recipe.description ?? "-"}</td>
                  <td className="py-3">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs bg-surface-muted border border-border-subtle text-text-muted">
                      {recipe.recipeType ?? "-"}
                    </span>
                  </td>
                  <td className="py-3 numeric">{recipe.timesUsed}</td>
                  <td className="py-3 numeric text-text-subtle">{recipe.updatedAt?.toLocaleString("th-TH") ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
