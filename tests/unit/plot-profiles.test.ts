import { describe, expect, it } from "vitest";

import { listPlotProfiles, mapPlotProfileRowToItem } from "@/src/server/plot-profiles";

describe("plot profiles read model", () => {
  it("maps DB row shape into card item shape", () => {
    const item = mapPlotProfileRowToItem({
      slug: "suan_ban",
      nameTh: "สวนบ้าน",
      lat: "12.552967",
      lon: "102.155557",
      stage: "fruit_set",
      soilType: "loamy_sandy",
      waterSource: "clean_mountain",
      sensitivityDrought: 9,
      sensitivityFlood: 3,
      criticalAsset: "showcase",
      notes: "พร้อมใช้งาน",
      updatedAt: "2026-03-14T15:44:00.000Z",
    });

    expect(item.slug).toBe("suan_ban");
    expect(item.lat).toBe(12.552967);
    expect(item.lon).toBe(102.155557);
    expect(item.updatedAt).toBeInstanceOf(Date);
  });

  it("returns fallback profiles when DATABASE_URL is missing", async () => {
    const original = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    const result = await listPlotProfiles();

    if (original) {
      process.env.DATABASE_URL = original;
    }

    expect(result.source).toBe("fallback");
    expect(result.status).toBe("missing_env");
    expect(result.items.length).toBeGreaterThanOrEqual(4);
    expect(result.items.some((item) => item.slug === "suan_makham")).toBe(true);
  });
});
