import { and, inArray, sql } from "drizzle-orm";

import { getDb } from "@/src/db/client";
import { activityLogs } from "@/src/db/schema";
import {
  buildActivityInsight,
  getEvaporationBand,
  summarizeDryness,
  type ActivityInsight,
  type WeatherInsightDay,
} from "@/src/domain/dashboard-brief";
import {
  buildDriftMetricsFromHistory,
  buildWeatherDiagnostics,
  dedupeWeatherRows,
  forDashboardWeatherQuery,
  groupWeatherRowsByLocationDay,
  loadWeatherRowsWithFallback,
  pickWindowRows,
  runWeatherQueryManager,
  toDayKeyInTimezone,
} from "@/src/server/weather/query-manager";
import type {
  DbReadStatus,
  NormalizedWeatherRow,
  WeatherDataStatus,
} from "@/src/server/weather/contracts";

export { buildWeatherDiagnostics, dedupeWeatherRows, loadWeatherRowsWithFallback };

export const DASHBOARD_PLOTS = ["สวนบ้าน", "สวนล่าง", "สวนมะขาม"] as const;

const PLOT_TO_LOCATION_ID: Record<(typeof DASHBOARD_PLOTS)[number], string> = {
  สวนบ้าน: "suan-ban",
  สวนล่าง: "suan-lang",
  สวนมะขาม: "suan-makham",
};

const PLOT_NAME_ALIASES: Record<(typeof DASHBOARD_PLOTS)[number], string[]> = {
  สวนบ้าน: [
    "สวนบ้าน",
    "suan-ban",
    "suan_ban",
    "home-garden",
    "home_garden",
    "แปลงพันธุ์ไม้",
    "praeng_phun",
    "praeng-phun",
    "pang-phan-mai",
    "pang_phan_mai",
    "plant-variety-plot",
    "plant_variety_plot",
    "nursery",
  ],
  สวนล่าง: ["สวนล่าง", "suan-lang", "suan_lang", "lower-garden", "lower_garden"],
  สวนมะขาม: ["สวนมะขาม", "suan-makham", "suan_makham", "tamarind-garden", "tamarind_garden"],
};

const PLOT_TOKEN_TO_DISPLAY_NAME = new Map<string, (typeof DASHBOARD_PLOTS)[number]>();

for (const [displayName, aliases] of Object.entries(PLOT_NAME_ALIASES) as Array<[(typeof DASHBOARD_PLOTS)[number], string[]]>) {
  PLOT_TOKEN_TO_DISPLAY_NAME.set(normalizeLocationToken(displayName), displayName);
  for (const alias of aliases) {
    PLOT_TOKEN_TO_DISPLAY_NAME.set(normalizeLocationToken(alias), displayName);
  }
}

const ACCEPTED_ACTIVITY_PLOT_NAMES = Array.from(
  new Set(
    Object.values(PLOT_NAME_ALIASES)
      .flat()
      .concat([...DASHBOARD_PLOTS]),
  ),
);

const LOCATION_ALIASES: Record<string, string[]> = {
  "suan-ban": [
    "suan-ban",
    "suan_ban",
    "home-garden",
    "home_garden",
    "home garden",
    "สวนบ้าน",
    "pang-phan-mai",
    "pang_phan_mai",
    "plant-variety-plot",
    "plant_variety_plot",
    "nursery",
    "แปลงพันธุ์ไม้",
  ],
  "suan-lang": ["suan-lang", "suan_lang", "lower-garden", "lower_garden", "lower garden", "สวนล่าง"],
  "suan-makham": [
    "suan-makham",
    "suan_makham",
    "tamarind-garden",
    "tamarind_garden",
    "tamarind garden",
    "สวนมะขาม",
  ],
};

const LOCATION_ALIAS_TO_CANONICAL = new Map<string, string>();

for (const [canonical, aliases] of Object.entries(LOCATION_ALIASES)) {
  LOCATION_ALIAS_TO_CANONICAL.set(canonical, canonical);
  for (const alias of aliases) {
    LOCATION_ALIAS_TO_CANONICAL.set(normalizeLocationToken(alias), canonical);
  }
}

export type PlotDashboardCard = {
  plotName: string;
  watering: ActivityInsight;
  spraying: ActivityInsight;
  weatherDays: WeatherInsightDay[];
  weatherWindowStatus: WeatherDataStatus;
  weatherWindowNotice: string | null;
  drynessSummary: string;
};

export type PlotDashboardResult = {
  status: DbReadStatus;
  weatherStatus: WeatherDataStatus;
  weatherNotice: string | null;
  cards: PlotDashboardCard[];
};

function mapDbErrorToStatus(error: unknown): DbReadStatus {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "28P01"
  ) {
    return "db_auth_failed";
  }

  return "db_query_failed";
}

function toDate(value: unknown) {
  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return null;
}

function normalizeLocationToken(value: string) {
  return value.trim().toLowerCase().replace(/[_\s]+/g, "-");
}

export function resolveCanonicalLocationId(rawValue: string | null | undefined) {
  if (!rawValue || !rawValue.trim()) {
    return null;
  }

  const token = normalizeLocationToken(rawValue);
  return LOCATION_ALIAS_TO_CANONICAL.get(token) ?? token;
}

export function resolveCanonicalPlotName(rawValue: string | null | undefined) {
  if (!rawValue || !rawValue.trim()) {
    return null;
  }

  return PLOT_TOKEN_TO_DISPLAY_NAME.get(normalizeLocationToken(rawValue)) ?? null;
}

function resolvePlotLocationId(plotName: string) {
  return PLOT_TO_LOCATION_ID[plotName as (typeof DASHBOARD_PLOTS)[number]] ?? resolveCanonicalLocationId(plotName);
}
async function loadRawWeatherRows() {
  const db = getDb();

  if (!db) {
    return null;
  }

  return runWeatherQueryManager(
    db as unknown as { execute: (query: unknown) => Promise<unknown> },
    {
      ...forDashboardWeatherQuery(),
      canonicalizeLocationId: resolveCanonicalLocationId,
    },
  );
}

function formatDayLabel(date: Date) {
  const weekday = date.toLocaleDateString("th-TH", { weekday: "short" });
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${weekday} ${day}/${month}`;
}

function mapWeatherDays(rows: NormalizedWeatherRow[], plotName: string, includeHistoricalFallback: boolean): WeatherInsightDay[] {
  const dedupedRows = dedupeWeatherRows(rows);
  const plotLocationId = resolvePlotLocationId(plotName);
  const globalRows = rows.filter((row) => row.locationId === null);
  const plotRows = rows.filter((row) => row.locationId === plotLocationId);
  const scopedHistoryRows = plotRows.length > 0 ? plotRows : globalRows;
  const groupedHistory = groupWeatherRowsByLocationDay(scopedHistoryRows, "Asia/Bangkok");

  const globalDedupedRows = dedupedRows.filter((row) => row.locationId === null);
  const plotDedupedRows = dedupedRows.filter((row) => row.locationId === plotLocationId);
  const selectedRows = plotDedupedRows.length > 0 ? plotDedupedRows : globalDedupedRows;

  const { windowRows } = pickWindowRows(selectedRows, {
    includeHistoricalFallback,
    timezone: "Asia/Bangkok",
    windowDays: 7,
  });

  return windowRows
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, 7)
    .map((row) => ({
      ...buildDriftMetricsFromHistory(
        groupedHistory.get(`${row.locationId ?? "global"}|${toDayKeyInTimezone(row.date, "Asia/Bangkok")}`) ?? [row],
      ),
      date: row.date,
      dateLabel: formatDayLabel(row.date),
      condition: row.condition,
      tempMaxC: row.tempMaxC,
      tempMinC: row.tempMinC,
      rainMm: row.rainMm,
      windKph: row.windKph,
      solarRadiationWm2: row.solarRadiationWm2,
      humidityPct: row.humidityPct,
      vpdKpa: row.vpdKpa,
      evaporationBand: getEvaporationBand(row.vpdKpa, row.windKph),
    }));
}

function isDbReadStatus(status: WeatherDataStatus): status is DbReadStatus {
  return status === "ready" || status === "missing_env" || status === "db_auth_failed" || status === "db_query_failed";
}

type LastActivityRecord = {
  plotName: (typeof DASHBOARD_PLOTS)[number];
  activityType: string;
  lastAt: Date;
};

async function loadLatestActivities(plotNames: readonly string[]) {
  const db = getDb();

  if (!db) {
    return {
      status: "missing_env" as DbReadStatus,
      records: [] as LastActivityRecord[],
    };
  }

  try {
    const rows = await db
      .select({
        plotName: activityLogs.plotName,
        activityType: activityLogs.activityType,
        lastAt: sql<Date>`max(${activityLogs.createdAt})`,
      })
      .from(activityLogs)
      .where(
        and(
          inArray(activityLogs.plotName, [...plotNames, ...ACCEPTED_ACTIVITY_PLOT_NAMES]),
          inArray(activityLogs.activityType, ["watering", "spraying"]),
        ),
      )
      .groupBy(activityLogs.plotName, activityLogs.activityType);

    const normalizedRows = rows
      .map((row) => {
        const canonicalPlotName = resolveCanonicalPlotName(row.plotName);
        const normalizedLastAt = toDate(row.lastAt);

        if (!canonicalPlotName || !normalizedLastAt) {
          return null;
        }

        return {
          ...row,
          plotName: canonicalPlotName,
          lastAt: normalizedLastAt,
        };
      })
      .filter((row): row is LastActivityRecord => row !== null);

    const latestPerPlotType = new Map<string, LastActivityRecord>();

    for (const row of normalizedRows) {
      const key = `${row.plotName}|${row.activityType}`;
      const existing = latestPerPlotType.get(key);

      if (!existing || row.lastAt > existing.lastAt) {
        latestPerPlotType.set(key, row);
      }
    }

    return {
      status: "ready" as DbReadStatus,
      records: [...latestPerPlotType.values()],
    };
  } catch (error) {
    return {
      status: mapDbErrorToStatus(error),
      records: [] as LastActivityRecord[],
    };
  }
}

function getLatestFor(records: LastActivityRecord[], plotName: string, activityType: "watering" | "spraying") {
  const found = records.find((record) => record.plotName === plotName && record.activityType === activityType);
  return found?.lastAt ?? null;
}

export async function listPlotDashboardCards(): Promise<PlotDashboardResult> {
  const [activityResult, weatherResult] = await Promise.all([
    loadLatestActivities(DASHBOARD_PLOTS),
    loadRawWeatherRows(),
  ]);

  const weatherStatus = weatherResult?.status ?? "missing_env";
  const weatherNotice =
    weatherResult?.notice ??
    (weatherStatus === "missing_env" ? "ยังไม่ได้ตั้งค่า DATABASE_URL ทำให้ดึงข้อมูลพยากรณ์อากาศไม่ได้" : null);
  const weatherRows = weatherResult?.parsedRows ?? [];
  const weatherDbStatus = isDbReadStatus(weatherStatus) ? weatherStatus : "ready";
  const status = [activityResult.status, weatherDbStatus].find((value) => value !== "ready") ?? "ready";

  const cards = DASHBOARD_PLOTS.map((plotName) => {
    const weatherDays = mapWeatherDays(weatherRows, plotName, false);

    return {
      plotName,
      watering: buildActivityInsight("watering", getLatestFor(activityResult.records, plotName, "watering")),
      spraying: buildActivityInsight("spraying", getLatestFor(activityResult.records, plotName, "spraying")),
      weatherDays,
      weatherWindowStatus: weatherStatus,
      weatherWindowNotice: weatherNotice,
      drynessSummary: summarizeDryness(weatherDays),
    } satisfies PlotDashboardCard;
  });

  return {
    status,
    weatherStatus,
    weatherNotice,
    cards,
  };
}
