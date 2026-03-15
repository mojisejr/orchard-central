import { describe, expect, it, vi } from "vitest";

import {
  buildDriftMetricsFromHistory,
  buildWeatherDiagnostics,
  dedupeWeatherRows,
  groupWeatherRowsByLocationDay,
  loadWeatherRowsWithFallback,
  mapWeatherRow,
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
    solarRadiationWm2: 420,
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
        sourceAttempts: ["weather_forecasts"],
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

    const result = await loadWeatherRowsWithFallback({ execute }, { mode: "current_window" });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(result.status).toBe("ready");
    expect(result.source).toBe("weather_forecast");
  });

  it("keeps ready status for single-day current data", async () => {
    const execute = vi
      .fn<(query: unknown) => Promise<unknown>>()
      .mockResolvedValueOnce({
        rows: [
          {
            forecast_date: "2026-03-20",
            location_id: "suan-lang",
            tc_max: 35,
            tc_min: 25,
            rh_percent: 60,
            fetched_at: "2026-03-13T23:57:36.000Z",
          },
        ],
      });

    const result = await runWeatherQueryManager(
      { execute },
      {
        mode: "current_window",
        now: new Date("2026-03-14T03:00:00.000Z"),
        timezone: "Asia/Bangkok",
        includeHistoricalFallback: false,
      },
    );

    expect(result.status).toBe("ready");
    expect(result.diagnostics.currentWindowRowCount).toBe(1);
  });

  it("surfaces no_current_window when only stale rows exist", async () => {
    const execute = vi
      .fn<(query: unknown) => Promise<unknown>>()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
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
        mode: "current_window",
        now: new Date("2026-03-14T03:00:00.000Z"),
        timezone: "Asia/Bangkok",
        includeHistoricalFallback: false,
      },
    );

    expect(result.status).toBe("no_current_window");
    expect(result.diagnostics.reasonCode).toBe("no_current_window");
  });

  it("applies location scope without global rows when disabled", async () => {
    const execute = vi
      .fn<(query: unknown) => Promise<unknown>>()
      .mockResolvedValueOnce({
        rows: [
          {
            forecast_date: "2026-03-20",
            location_id: "suan-lang",
            tc_max: 35,
            tc_min: 25,
            rh_percent: 60,
          },
        ],
      });

    const result = await runWeatherQueryManager(
      { execute },
      {
        mode: "current_window",
        locationIds: ["suan-lang"],
        includeGlobalRows: false,
      },
    );

    expect(result.status).toBe("ready");
    expect(result.diagnostics.locationIds).toEqual(["suan-lang"]);
    expect(result.diagnostics.includeGlobalRows).toBe(false);
  });

  it("marks source_exhausted reason when query errors happen with no data", () => {
    const diagnostics = buildWeatherDiagnostics([], [], null, {
      status: "no_data",
      queryError: true,
      sourceAttempts: ["weather_forecasts", "weather_forecast"],
    });

    expect(diagnostics.reasonCode).toBe("source_exhausted");
  });

  it("parses solar radiation from supported aliases", () => {
    const fromSwdown = mapWeatherRow({
      forecast_date: "2026-03-20",
      swdown: 512.4,
    });

    const fromShortwave = mapWeatherRow({
      forecast_date: "2026-03-20",
      shortwave_radiation: "468.2",
    });

    expect(fromSwdown?.solarRadiationWm2).toBe(512.4);
    expect(fromShortwave?.solarRadiationWm2).toBe(468.2);
  });

  it("builds bounded confidence metrics from run history", () => {
    const metrics = buildDriftMetricsFromHistory([
      buildRow({ rainMm: 8, fetchedAt: new Date("2026-03-13T12:00:00.000Z") }),
      buildRow({ rainMm: 6, fetchedAt: new Date("2026-03-13T08:00:00.000Z") }),
      buildRow({ rainMm: 4, fetchedAt: new Date("2026-03-13T04:00:00.000Z") }),
    ]);

    expect(metrics.rainConfidencePct).toBeGreaterThanOrEqual(0);
    expect(metrics.rainConfidencePct).toBeLessThanOrEqual(100);
    expect(metrics.trend3Run).toBe("up");
    expect(metrics.confidenceBand).toBe("medium");
  });

  it("flags trend flips when direction changes across last 3 runs", () => {
    const metrics = buildDriftMetricsFromHistory([
      buildRow({ rainMm: 1, fetchedAt: new Date("2026-03-13T12:00:00.000Z") }),
      buildRow({ rainMm: 5, fetchedAt: new Date("2026-03-13T08:00:00.000Z") }),
      buildRow({ rainMm: 2, fetchedAt: new Date("2026-03-13T04:00:00.000Z") }),
    ]);

    expect(metrics.flipFlag).toBe(true);
    expect(metrics.confidenceBand).toBe("low");
  });

  it("groups rows by location and day with latest run first", () => {
    const grouped = groupWeatherRowsByLocationDay([
      buildRow({ fetchedAt: new Date("2026-03-13T08:00:00.000Z") }),
      buildRow({ fetchedAt: new Date("2026-03-13T12:00:00.000Z") }),
    ]);

    const key = "suan-ban|2026-03-14";
    const history = grouped.get(key) ?? [];

    expect(history).toHaveLength(2);
    expect(history[0]?.fetchedAt?.toISOString()).toBe("2026-03-13T12:00:00.000Z");
  });
});
