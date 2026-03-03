import { describe, expect, it } from "vitest";

import {
  buildFormulaBasedMetadata,
  formulaSchema,
  scaleFormulaByVolume,
} from "@/src/domain/formula";

describe("formula domain", () => {
  it("scales ingredients from 200L to 400L", () => {
    const formula = formulaSchema.parse({
      id: "f-11",
      name: "สูตร 11 ไฟท็อป",
      baseVolumeLiters: 200,
      ingredients: [
        { name: "ฟอสอีทิล", amount: 100, unit: "ml" },
        { name: "แมนโคเซบ", amount: 80, unit: "g" },
      ],
    });

    const scaled = scaleFormulaByVolume(formula, 400);

    expect(scaled).toEqual([
      { name: "ฟอสอีทิล", amount: 200, unit: "ml" },
      { name: "แมนโคเซบ", amount: 160, unit: "g" },
    ]);
  });

  it("builds formula based metadata", () => {
    const payload = buildFormulaBasedMetadata({
      action: "spray",
      plotSlug: "suan_ban",
      formulaId: "f-11",
      actualVolumeLiters: 300,
      baseVolumeLiters: 200,
      note: "พ่นช่วงเช้า",
    });

    expect(payload).toEqual({
      action: "spray",
      formula_id: "f-11",
      details: {
        base_volume: 200,
        actual_usage: 300,
        plot_slug: "suan_ban",
      },
      context: "formula_based",
      note: "พ่นช่วงเช้า",
    });
  });

  it("throws when target volume is invalid", () => {
    const formula = formulaSchema.parse({
      id: "f-22",
      name: "สูตรบำรุงใบ",
      baseVolumeLiters: 200,
      ingredients: [{ name: "อะมิโน", amount: 50, unit: "ml" }],
    });

    expect(() => scaleFormulaByVolume(formula, 0)).toThrow(
      "targetVolumeLiters must be greater than 0",
    );
  });
});
