import { describe, expect, it } from "vitest";

import {
  DASHBOARD_PLOTS,
  resolveCanonicalPlotName,
  resolvePlotNameAliases,
} from "@/src/domain/plot-aliases";

describe("plot alias resolver", () => {
  it("keeps dashboard plot contract stable", () => {
    expect(DASHBOARD_PLOTS).toEqual(["สวนบ้าน", "สวนล่าง", "สวนมะขาม"]);
  });

  it("normalizes aliases to canonical Thai dashboard names", () => {
    expect(resolveCanonicalPlotName("suan_ban")).toBe("สวนบ้าน");
    expect(resolveCanonicalPlotName("praeng_phun")).toBe("สวนบ้าน");
    expect(resolveCanonicalPlotName("suan-lang")).toBe("สวนล่าง");
  });

  it("expands canonical alias list for activity log filtering", () => {
    const aliases = resolvePlotNameAliases("สวนบ้าน");

    expect(aliases).not.toBeNull();
    expect(aliases).toContain("สวนบ้าน");
    expect(aliases).toContain("suan_ban");
    expect(aliases).toContain("suan-ban");
    expect(aliases).toContain("nursery");
    expect(aliases).toContain("แปลงพันธุ์ไม้");
  });

  it("returns null for unknown custom text so caller can apply fallback matching", () => {
    expect(resolvePlotNameAliases("unknown custom plot")).toBeNull();
  });
});
