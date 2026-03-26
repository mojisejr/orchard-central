import { describe, expect, it } from "vitest";

import {
  buildActiveFilterSummary,
  hasActiveLogFilters,
  normalizeLogsPageFilters,
  toLogQueryParams,
  toRecentActivityLogParams,
} from "@/src/domain/logs-filters";

describe("logs filter query domain", () => {
  it("normalizes query values and falls back sort to desc", () => {
    const normalized = normalizeLogsPageFilters({
      plotName: ["สวนบ้าน", "ignored"],
      sort: "invalid",
      dateStart: "2026-03-10",
      dateEnd: "2026-03-12",
    });

    expect(normalized).toEqual({
      plotName: "สวนบ้าน",
      sort: "desc",
      dateStart: "2026-03-10",
      dateEnd: "2026-03-12",
    });
  });

  it("builds URL query params and supports roundtrip", () => {
    const filters = {
      plotName: "สวนล่าง",
      sort: "asc" as const,
      dateStart: "2026-03-01",
      dateEnd: "2026-03-14",
    };

    const queryString = toLogQueryParams(filters).toString();
    const roundtrip = normalizeLogsPageFilters(Object.fromEntries(new URLSearchParams(queryString).entries()));

    expect(roundtrip).toEqual(filters);
  });

  it("reports active filters and creates readable summary", () => {
    const filters = {
      plotName: "สวนบ้าน",
      sort: "asc" as const,
      dateStart: "2026-03-01",
      dateEnd: "",
    };

    expect(hasActiveLogFilters(filters)).toBe(true);
    expect(buildActiveFilterSummary(filters)).toEqual(["สวน: สวนบ้าน", "เรียง: เก่า -> ใหม่", "เริ่ม: 2026-03-01"]);
  });

  it("maps empty filter values to safe action params", () => {
    const params = toRecentActivityLogParams({
      plotName: "",
      sort: "desc",
      dateStart: "",
      dateEnd: "",
    });

    expect(params).toEqual({
      plotName: undefined,
      sort: "desc",
      dateStart: undefined,
      dateEnd: undefined,
    });
  });
});
