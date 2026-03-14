import { describe, expect, it, vi } from "vitest";

import {
  buildWeatherDiagnostics,
  dedupeWeatherRows,
  loadWeatherRowsWithFallback,
  pickWindowRows,
  resolveWeatherStatus,
  runWeatherQueryManager,
  toDayKeyInTimezone,
} from "@/src/server/weather/query-manager";
import type { NormalizedWeatherRow } from "@/src/server/weather/contracts";

function buildRow(partial: Partial<NormalizedWeatherRow>): NormalizedWeatherRow {
  return {
    locationId: "suan-ban",
    date: new Date("2026-03-14T00:00:00.000Z"),
    tempMaxC: 34,
    tempMinC: 25,
    humidityPct: 65,
    windKph: 10,
    rainMm: 0,
    condition: "แดดจัด",
    vpdKpa: 1.4,
    fetchedAt: new Date("2026-03-13T12:00:00.000Z"),
    ...partial,
  };
}

describe("weather query manager", () => {
  it("deduplicates same location/day by latest fetched_at", () => {
    const rows = dedupeWeatherRows([
      buildRow({ fetchedAt: new Date("2026-03-13T10:00:00.000Z"), condition: "เมฆบางส่วน" }),
      buildRow({ fetchedAt: new Date("2026-03-13T11:00:00.000Z"), condition: "แดดจัด" }),
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.condition).toBe("แดดจัด");
  });

  it("keeps current window strict by default", () => {
    const rows = [
      buildRow({ date: new Date("2026-03-01T00:00:00.000Z") }),
      buildRow({ date: new Date("2026-03-02T00:00:00.000Z") }),
    ];

    const selected = pickWindowRows(rows, {
      now: new Date("2026-03-14T03:00:00.000Z"),
      timezone: "Asia/Bangkok",
      windowDays: 7,
      includeHistoricalFallback: false,
    });

    expect(selected.windowRows).toHaveLength(0);
    expect(selected.usedHistoricalFallback).toBe(false);
  });

  it("can opt in to historical fallback", () => {
    const rows = [
      buildRow({ date: new Date("2026-03-01T00:00:00.000Z") }),
      buildRow({ date: new Date("2026-03-02T00:00:00.000Z") }),
      buildRow({ date: new Date("2026-03-03T00:00:00.000Z") }),
    ];

    const selected = pickWindowRows(rows, {
      now: new Date("2026-03-14T03:00:00.000Z"),
      timezone: "Asia/Bangkok",
      windowDays: 7,
      includeHistoricalFallback: true,
    });

    expect(selected.windowRows.length).toBeGreaterThan(0);
    expect(selected.usedHistoricalFallback).toBe(true);
  });

  it("handles timezone day-key boundaries in Asia/Bangkok", () => {
    const beforeMidnightUtc = new Date("2026-03-14T16:59:59.000Z");
    const afterMidnightUtc = new Date("2026-03-14T17:00:01.000Z");

    expect(toDayKeyInTimezone(beforeMidnightUtc, "Asia/Bangkok")).toBe("2026-03-14");
    expect(toDayKeyInTimezone(afterMidnightUtc, "Asia/Bangkok")).toBe("2026-03-15");
  });

  it("returns no_current_window status when data exists but not in current range", () => {
    const diagnostics = buildWeatherDiagnostics(
      [{ forecast_date: "2026-03-01" }],
      [buildRow({ date: new Date("2026-03-01T00:00:00.000Z") })],
      "weather_forecasts",
      { currentWindowRowCount: 0 },
    );

    const status = resolveWeatherStatus(
      {
        status: "ready",
        rows: [{ forecast_date: "2026-03-01" }],
        source: "weather_forecasts",
        hadQueryError: false,
      },
      diagnostics,
    );

    expect(status).toBe("no_current_window");
  });

  it("falls back to secondary table when primary has empty rows", async () => {
    const execute = vi
      .fn<(query: unknown) => Promise<unknown>>()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ forecast_date: "2026-03-14", tc_max: 35, tc_min: 25, location_id: "suan-ban" }],
      });

    const result = await loadWeatherRowsWithFallback({ execute });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(result.status).toBe("ready");
    expect(result.source).toBe("weather_forecast");
  });

  it("returns ready manager result with strict window notice when rows are stale", async () => {
    const execute = vi
      .fn<(query: unknown) => Promise<unknown>>()
      .mockResolvedValueOnce({
        rows: [
          {
            forecast_date: "2026-03-01",
            location_id: "suan-ban",
            tc_max: 35,
            tc_min: 25,
            rh_percent: 60,
            fetched_at: "2026-03-01T12:00:00.000Z",
          },
        ],
      });

    const result = await runWeatherQueryManager(
      { execute },
      {
        now: new Date("2026-03-14T03:00:00.000Z"),
        timezone: "Asia/Bangkok",
        includeHistoricalFallback: false,
      },
    );

    expect(result.status).toBe("no_current_window");
    expect(result.notice).toContain("ช่วงวันปัจจุบัน");
    expect(result.diagnostics.parsedRowCount).toBe(1);
  });
});
