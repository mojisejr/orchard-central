import { describe, expect, it } from "vitest";

import {
  buildActivityInsight,
  calculateVpdKpa,
  formatDateDmy,
  getElapsedDays,
  getEvaporationBand,
} from "@/src/domain/dashboard-brief";

describe("dashboard brief domain", () => {
  it("formats date as dd/mm/yyyy", () => {
    expect(formatDateDmy(new Date("2026-03-11T06:00:00+07:00"))).toBe("11/03/2026");
  });

  it("calculates elapsed days from local date boundary", () => {
    const from = new Date("2026-03-11T08:30:00+07:00");
    const to = new Date("2026-03-13T07:00:00+07:00");

    expect(getElapsedDays(from, to)).toBe(2);
  });

  it("maps watering activities to warning after 2 days", () => {
    const now = new Date("2026-03-13T10:00:00+07:00");
    const lastAt = new Date("2026-03-11T06:00:00+07:00");

    const insight = buildActivityInsight("watering", lastAt, now);

    expect(insight.daysSince).toBe(2);
    expect(insight.tone).toBe("warn");
    expect(insight.icon).toBe("⚠️");
  });

  it("calculates VPD close to known value", () => {
    const vpd = calculateVpdKpa(25, 50);

    expect(vpd).not.toBeNull();
    expect(vpd as number).toBeGreaterThan(1.55);
    expect(vpd as number).toBeLessThan(1.61);
  });

  it("classifies evaporation band from VPD + wind", () => {
    expect(getEvaporationBand(1.6, 10)).toBe("fast");
    expect(getEvaporationBand(0.8, 5)).toBe("slow");
  });
});
