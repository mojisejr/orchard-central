import { z } from "zod";

export const ingredientSchema = z.object({
  name: z.string().min(1),
  amount: z.number().positive(),
  unit: z.string().min(1),
});

export const formulaSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  baseVolumeLiters: z.number().int().positive().default(200),
  ingredients: z.array(ingredientSchema).min(1),
});

export type Formula = z.infer<typeof formulaSchema>;
export type FormulaIngredient = z.infer<typeof ingredientSchema>;

export function scaleFormulaByVolume(formula: Formula, targetVolumeLiters: number): FormulaIngredient[] {
  if (targetVolumeLiters <= 0) {
    throw new Error("targetVolumeLiters must be greater than 0");
  }

  const ratio = targetVolumeLiters / formula.baseVolumeLiters;

  return formula.ingredients.map((ingredient) => ({
    ...ingredient,
    amount: Number((ingredient.amount * ratio).toFixed(4)),
  }));
}

export const activityLogInputSchema = z.object({
  action: z.enum(["spray", "fertilize", "water"]),
  plotSlug: z.string().min(1),
  formulaId: z.string().min(1),
  actualVolumeLiters: z.number().positive(),
  baseVolumeLiters: z.number().int().positive().default(200),
  note: z.string().optional(),
});

export type ActivityLogInput = z.infer<typeof activityLogInputSchema>;

export function buildFormulaBasedMetadata(input: ActivityLogInput) {
  const parsed = activityLogInputSchema.parse(input);

  return {
    action: parsed.action,
    formula_id: parsed.formulaId,
    details: {
      base_volume: parsed.baseVolumeLiters,
      actual_usage: parsed.actualVolumeLiters,
      plot_slug: parsed.plotSlug,
    },
    context: "formula_based" as const,
    note: parsed.note ?? null,
  };
}
