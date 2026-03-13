import { and, inArray, sql } from "drizzle-orm";

import { getDb } from "@/src/db/client";
import { activityLogs } from "@/src/db/schema";
import {
  buildActivityInsight,
  calculateVpdKpa,
  getEvaporationBand,
  summarizeDryness,
  type ActivityInsight,
  type WeatherInsightDay,
} from "@/src/domain/dashboard-brief";

type DbReadStatus = "ready" | "missing_env" | "db_auth_failed" | "db_query_failed";
type WeatherDataStatus = DbReadStatus | "no_data" | "schema_mismatch";

type RawWeatherRow = Record<string, unknown>;

type WeatherDbLike = {
  execute: (query: unknown) => Promise<unknown>;
};

type NormalizedWeatherRow = {
  locationId: string | null;
  date: Date;
  tempMaxC: number | null;
  tempMinC: number | null;
  humidityPct: number | null;
  windKph: number | null;
  rainMm: number | null;
  condition: string;
  vpdKpa: number | null;
  fetchedAt: Date | null;
};

type WeatherQueryCandidate = {
  source: "weather_forecasts" | "weather_forecast";
  query: string;
};

type WeatherLoadResult = {
  status: DbReadStatus;
  rows: RawWeatherRow[];
  source: WeatherQueryCandidate["source"] | null;
  hadQueryError: boolean;
};

type WeatherDiagnostics = {
  source: WeatherQueryCandidate["source"] | null;
  fetchedRowCount: number;
  parsedRowCount: number;
};

export const DASHBOARD_PLOTS = ["แปลงพันธุ์ไม้", "สวนบ้าน", "สวนล่าง", "สวนมะขาม"] as const;

const PLOT_TO_LOCATION_ID: Record<(typeof DASHBOARD_PLOTS)[number], string> = {
  แปลงพันธุ์ไม้: "plant-variety-plot",
  สวนบ้าน: "home-garden",
  สวนล่าง: "lower-garden",
  สวนมะขาม: "tamarind-garden",
};

const LOCATION_ALIASES: Record<string, string[]> = {
  "plant-variety-plot": ["plant-variety-plot", "plant_variety_plot", "plant nursery", "nursery", "แปลงพันธุ์ไม้"],
  "home-garden": ["home-garden", "home_garden", "home garden", "สวนบ้าน"],
  "lower-garden": ["lower-garden", "lower_garden", "lower garden", "สวนล่าง"],
  "tamarind-garden": ["tamarind-garden", "tamarind_garden", "tamarind garden", "สวนมะขาม"],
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

function toNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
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

function resolvePlotLocationId(plotName: string) {
  return PLOT_TO_LOCATION_ID[plotName as (typeof DASHBOARD_PLOTS)[number]] ?? resolveCanonicalLocationId(plotName);
}

function pickValue(row: RawWeatherRow, keys: string[]) {
  for (const key of keys) {
    if (key in row) {
      return row[key];
    }
  }

  return undefined;
}

function mapWeatherRow(row: RawWeatherRow): NormalizedWeatherRow | null {
  const forecastDate = toDate(
    pickValue(row, ["forecast_date", "date", "forecast_at", "forecast_datetime", "timestamp"]),
  );

  if (!forecastDate) {
    return null;
  }

  const tempMaxC = toNumber(pickValue(row, ["tc_max", "temp_max_c", "max_temp_c", "temperature_max", "temp_max"]));
  const tempMinC = toNumber(pickValue(row, ["tc_min", "temp_min_c", "min_temp_c", "temperature_min", "temp_min"]));
  const tempMeanC =
    toNumber(pickValue(row, ["temp_c", "temperature_c", "temperature"])) ??
    (tempMaxC !== null && tempMinC !== null ? (tempMaxC + tempMinC) / 2 : null);
  const humidityPct = toNumber(
    pickValue(row, ["rh_percent", "humidity_pct", "humidity", "rh_pct", "relative_humidity"]),
  );
  const windKph = toNumber(pickValue(row, ["wind_kph", "wind_speed_kph", "wind", "wind_speed"]));
  const rainMm = toNumber(pickValue(row, ["rain_mm", "precip_mm", "precipitation_mm", "rainfall_mm"]));
  const condition =
    (pickValue(row, ["condition", "weather", "weather_text", "summary"]) as string | undefined) ?? "ไม่ระบุ";
  const fetchedAt = toDate(pickValue(row, ["fetched_at", "updated_at", "created_at"]));
  const locationRaw =
    (pickValue(row, ["location_id", "plot_slug", "plot_name", "plot", "zone_name", "garden_name"]) as
      | string
      | undefined) ?? null;

  return {
    locationId: resolveCanonicalLocationId(locationRaw),
    date: forecastDate,
    tempMaxC,
    tempMinC,
    humidityPct,
    windKph,
    rainMm,
    condition,
    vpdKpa: calculateVpdKpa(tempMeanC, humidityPct),
    fetchedAt,
  };
}

const WEATHER_QUERY_CANDIDATES: WeatherQueryCandidate[] = [
  {
    source: "weather_forecasts",
    query:
      "select * from weather_forecasts where forecast_date >= CURRENT_DATE order by forecast_date asc, fetched_at desc nulls last limit 1200",
  },
  {
    source: "weather_forecast",
    query:
      "select * from weather_forecast where forecast_date >= CURRENT_DATE order by forecast_date asc, updated_at desc nulls last limit 1200",
  },
];

function normalizeDbRows(result: unknown) {
  if (Array.isArray(result)) {
    return result as RawWeatherRow[];
  }

  if (typeof result === "object" && result !== null && "rows" in result) {
    return (((result as { rows?: unknown }).rows ?? []) as RawWeatherRow[]);
  }

  return [] as RawWeatherRow[];
}

export async function loadWeatherRowsWithFallback(db: WeatherDbLike): Promise<WeatherLoadResult> {
  let hadQueryError = false;
  let lastErrorStatus: DbReadStatus | null = null;

  for (const candidate of WEATHER_QUERY_CANDIDATES) {
    try {
      const result = await db.execute(sql.raw(candidate.query));
      const rows = normalizeDbRows(result);

      if (rows.length > 0) {
        return {
          status: "ready",
          rows,
          source: candidate.source,
          hadQueryError,
        };
      }
    } catch (error) {
      hadQueryError = true;
      lastErrorStatus = mapDbErrorToStatus(error);
    }
  }

  if (lastErrorStatus) {
    return {
      status: lastErrorStatus,
      rows: [],
      source: null,
      hadQueryError,
    };
  }

  return {
    status: "ready",
    rows: [],
    source: null,
    hadQueryError,
  };
}

async function loadRawWeatherRows() {
  const db = getDb();

  if (!db) {
    return {
      status: "missing_env" as DbReadStatus,
      rows: [] as RawWeatherRow[],
      source: null,
      hadQueryError: false,
    };
  }

  return loadWeatherRowsWithFallback(db as unknown as WeatherDbLike);
}

function normalizeDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDayLabel(date: Date) {
  const weekday = date.toLocaleDateString("th-TH", { weekday: "short" });
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${weekday} ${day}/${month}`;
}

function toDayKey(date: Date) {
  const normalized = normalizeDay(date);
  const yyyy = normalized.getFullYear();
  const mm = String(normalized.getMonth() + 1).padStart(2, "0");
  const dd = String(normalized.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function dedupeWeatherRows(rows: NormalizedWeatherRow[]) {
  const deduped = new Map<string, NormalizedWeatherRow>();

  for (const row of rows) {
    const key = `${row.locationId ?? "global"}|${toDayKey(row.date)}`;
    const existing = deduped.get(key);

    if (!existing) {
      deduped.set(key, row);
      continue;
    }

    const existingTs = existing.fetchedAt?.getTime() ?? 0;
    const candidateTs = row.fetchedAt?.getTime() ?? 0;

    if (candidateTs >= existingTs) {
      deduped.set(key, row);
    }
  }

  return [...deduped.values()];
}

function parseWeatherRows(rows: RawWeatherRow[]) {
  return rows
    .map(mapWeatherRow)
    .filter((row): row is NormalizedWeatherRow => row !== null);
}

export function buildWeatherDiagnostics(rows: RawWeatherRow[], parsedRows: NormalizedWeatherRow[], source: WeatherDiagnostics["source"]) {
  return {
    source,
    fetchedRowCount: rows.length,
    parsedRowCount: parsedRows.length,
  } satisfies WeatherDiagnostics;
}

function mapWeatherDays(rows: NormalizedWeatherRow[], plotName: string): WeatherInsightDay[] {
  const dedupedRows = dedupeWeatherRows(rows);
  const plotLocationId = resolvePlotLocationId(plotName);
  const globalRows = dedupedRows.filter((row) => row.locationId === null);
  const plotRows = dedupedRows.filter((row) => row.locationId === plotLocationId);
  const selectedRows = plotRows.length > 0 ? plotRows : globalRows;

  const today = normalizeDay(new Date());
  const sevenDaysLater = new Date(today);
  sevenDaysLater.setDate(today.getDate() + 6);

  return selectedRows
    .filter((row) => {
      const rowDay = normalizeDay(row.date);
      return rowDay >= today && rowDay <= sevenDaysLater;
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, 7)
    .map((row) => ({
      date: row.date,
      dateLabel: formatDayLabel(row.date),
      condition: row.condition,
      tempMaxC: row.tempMaxC,
      tempMinC: row.tempMinC,
      rainMm: row.rainMm,
      windKph: row.windKph,
      humidityPct: row.humidityPct,
      vpdKpa: row.vpdKpa,
      evaporationBand: getEvaporationBand(row.vpdKpa, row.windKph),
    }));
}

function resolveWeatherStatus(result: WeatherLoadResult, diagnostics: WeatherDiagnostics): WeatherDataStatus {
  if (result.status !== "ready") {
    return result.status;
  }

  if (diagnostics.fetchedRowCount === 0) {
    return "no_data";
  }

  if (diagnostics.parsedRowCount === 0) {
    return "schema_mismatch";
  }

  return "ready";
}

function buildWeatherNotice(status: WeatherDataStatus, diagnostics: WeatherDiagnostics) {
  if (status === "ready") {
    return null;
  }

  if (status === "missing_env") {
    return "ยังไม่ได้ตั้งค่า DATABASE_URL ทำให้ดึงข้อมูลพยากรณ์อากาศไม่ได้";
  }

  if (status === "db_auth_failed") {
    return "เชื่อมต่อฐานข้อมูลพยากรณ์ไม่สำเร็จ: รหัสผ่านไม่ถูกต้อง (auth failed)";
  }

  if (status === "db_query_failed") {
    return "ดึงข้อมูลพยากรณ์ล้มเหลวจาก query/database endpoint กรุณาตรวจสอบสิทธิ์และเครือข่าย";
  }

  if (status === "schema_mismatch") {
    return `พบข้อมูลพยากรณ์ ${diagnostics.fetchedRowCount} แถว แต่ parse ไม่ผ่าน schema ปัจจุบัน (source=${diagnostics.source ?? "unknown"})`;
  }

  return "ยังไม่พบข้อมูลพยากรณ์ตั้งแต่วันนี้ในตาราง weather_forecasts/weather_forecast";
}

type LastActivityRecord = {
  plotName: string;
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
      .where(and(inArray(activityLogs.plotName, [...plotNames]), inArray(activityLogs.activityType, ["watering", "spraying"])))
      .groupBy(activityLogs.plotName, activityLogs.activityType);

    return {
      status: "ready" as DbReadStatus,
      records: rows,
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

  const status = [activityResult.status, weatherResult.status].find((value) => value !== "ready") ?? "ready";
  const parsedWeatherRows = parseWeatherRows(weatherResult.rows);
  const weatherDiagnostics = buildWeatherDiagnostics(weatherResult.rows, parsedWeatherRows, weatherResult.source);
  const weatherStatus = resolveWeatherStatus(weatherResult, weatherDiagnostics);
  const weatherNotice = buildWeatherNotice(weatherStatus, weatherDiagnostics);

  const cards = DASHBOARD_PLOTS.map((plotName) => {
    const weatherDays = mapWeatherDays(parsedWeatherRows, plotName);

    return {
      plotName,
      watering: buildActivityInsight("watering", getLatestFor(activityResult.records, plotName, "watering")),
      spraying: buildActivityInsight("spraying", getLatestFor(activityResult.records, plotName, "spraying")),
      weatherDays,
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
