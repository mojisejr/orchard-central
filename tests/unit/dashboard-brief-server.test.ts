import { describe, expect, it, vi } from "vitest";

import {
  DASHBOARD_PLOTS,
  buildWeatherDiagnostics,
  dedupeWeatherRows,
  loadWeatherRowsWithFallback,
  resolveCanonicalPlotName,
  resolveCanonicalLocationId,
} from "@/src/server/dashboard-brief";
import { pickWindowRows } from "@/src/server/weather/query-manager";

describe("dashboard weather server pipeline", () => {
  it("maps SSOT and Thai aliases to canonical location IDs", () => {
    expect(resolveCanonicalLocationId("สวนบ้าน")).toBe("suan-ban");
    expect(resolveCanonicalLocationId("home_garden")).toBe("suan-ban");
    expect(resolveCanonicalLocationId("pang-phan-mai")).toBe("suan-ban");
    expect(resolveCanonicalLocationId("nursery")).toBe("suan-ban");
    expect(resolveCanonicalLocationId("suan-ban")).toBe("suan-ban");
    expect(resolveCanonicalLocationId("lower garden")).toBe("suan-lang");
  });

  it("normalizes activity plot slugs to Thai dashboard plot names", () => {
    expect(resolveCanonicalPlotName("suan_ban")).toBe("สวนบ้าน");
    expect(resolveCanonicalPlotName("suan-lang")).toBe("สวนล่าง");
    expect(resolveCanonicalPlotName("praeng_phun")).toBe("สวนบ้าน");
    expect(resolveCanonicalPlotName("แปลงพันธุ์ไม้")).toBe("สวนบ้าน");
  });

  it("keeps dashboard cards aligned with consolidated plot policy", () => {
    expect(DASHBOARD_PLOTS).toEqual(["สวนบ้าน", "สวนล่าง", "สวนมะขาม"]);
  });

  it("deduplicates location/date by latest fetchedAt", () => {
    const deduped = dedupeWeatherRows([
      {
        locationId: "home-garden",
        date: new Date("2026-03-14T00:00:00.000Z"),
        tempMaxC: 34,
        tempMinC: 25,
        humidityPct: 70,
        windKph: 8,
        rainMm: 0,
        solarRadiationWm2: 450,
        condition: "มีเมฆ",
        vpdKpa: 1.2,
        fetchedAt: new Date("2026-03-13T10:00:00.000Z"),
      },
      {
        locationId: "home-garden",
        date: new Date("2026-03-14T00:00:00.000Z"),
        tempMaxC: 36,
        tempMinC: 24,
        humidityPct: 60,
        windKph: 12,
        rainMm: 0,
        solarRadiationWm2: 620,
        condition: "แดดจัด",
        vpdKpa: 1.6,
        fetchedAt: new Date("2026-03-13T12:00:00.000Z"),
      },
    ]);

    expect(deduped).toHaveLength(1);
    expect(deduped[0]?.condition).toBe("แดดจัด");
    expect(deduped[0]?.locationId).toBe("home-garden");
    expect(deduped[0]?.solarRadiationWm2).toBe(620);
  });

  it("falls back to secondary weather table when primary returns empty rows", async () => {
    const execute = vi
      .fn<(query: unknown) => Promise<unknown>>()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{
          location_id: "home-garden",
          forecast_date: "2026-03-14",
          tc_max: 35,
          tc_min: 25,
          rh_percent: 64,
          swdown: 540,
          fetched_at: "2026-03-13T12:00:00.000Z",
        }],
      });

    const result = await loadWeatherRowsWithFallback({ execute });

    expect(execute).toHaveBeenCalledTimes(2);
    expect(result.status).toBe("ready");
    expect(result.rows).toHaveLength(1);
    expect(result.source).toBe("weather_forecast");
    expect((result.rows[0] as { swdown?: number }).swdown).toBe(540);
  });

  it("surfaces diagnostics when fetched rows cannot be parsed", () => {
    const diagnostics = buildWeatherDiagnostics(
      [{ foo: "bar" }],
      [],
      "weather_forecasts",
    );

    expect(diagnostics.fetchedRowCount).toBe(1);
    expect(diagnostics.parsedRowCount).toBe(0);
    expect(diagnostics.source).toBe("weather_forecasts");
  });

  it("keeps strict 7-day window for dashboard and does not auto-fallback historical", () => {
    const selected = pickWindowRows(
      [
        {
          locationId: "suan-ban",
          date: new Date("2026-03-01T00:00:00.000Z"),
          tempMaxC: 34,
          tempMinC: 25,
          humidityPct: 70,
          windKph: 8,
          rainMm: 0,
          solarRadiationWm2: null,
          condition: "มีเมฆ",
          vpdKpa: 1.2,
          fetchedAt: new Date("2026-03-01T10:00:00.000Z"),
        },
      ],
      {
        now: new Date("2026-03-14T03:00:00.000Z"),
        timezone: "Asia/Bangkok",
        windowDays: 7,
        includeHistoricalFallback: false,
      },
    );

    expect(selected.windowRows).toHaveLength(0);
    expect(selected.usedHistoricalFallback).toBe(false);
  });
});
