export type ParsedIngredientInput = {
  name: string;
  amount: number;
  unit: string;
};

export function mapChemicalsToFormulaIngredients(chemicals: unknown): ParsedIngredientInput[] {
  if (!Array.isArray(chemicals)) {
    return [];
  }

  return chemicals
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const candidate = item as {
        name?: unknown;
        amount?: unknown;
        unit?: unknown;
      };

      const rawName = typeof candidate.name === "string" ? candidate.name.trim() : "";
      const rawUnit = typeof candidate.unit === "string" ? candidate.unit.trim() : "";

      let amount = Number.NaN;

      if (typeof candidate.amount === "number") {
        amount = candidate.amount;
      } else if (typeof candidate.amount === "string") {
        const matchedNumber = candidate.amount.match(/[0-9]+(?:\.[0-9]+)?/);
        amount = matchedNumber ? Number(matchedNumber[0]) : Number.NaN;
      }

      if (!rawName || !rawUnit || !Number.isFinite(amount) || amount <= 0) {
        return null;
      }

      return {
        name: rawName,
        amount,
        unit: rawUnit,
      };
    })
    .filter((item): item is ParsedIngredientInput => Boolean(item));
}
