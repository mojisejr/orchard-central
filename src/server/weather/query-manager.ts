import { sql } from "drizzle-orm";

import { calculateVpdKpa } from "@/src/domain/dashboard-brief";
import type {
  DbReadStatus,
  NormalizedWeatherRow,
  RawWeatherRow,
  WeatherDataStatus,
  WeatherDbLike,
  WeatherDiagnostics,
  WeatherLoadResult,
  WeatherQueryCandidate,
  WeatherQueryManagerOptions,
  WeatherQueryManagerResult,
  WeatherWindowSelection,
} from "@/src/server/weather/contracts";

const DEFAULT_TIMEZONE = "Asia/Bangkok";
const DEFAULT_WINDOW_DAYS = 7;
const DEFAULT_MAX_ROWS = 1200;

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

function pickValue(row: RawWeatherRow, keys: string[]) {
  for (const key of keys) {
    if (key in row) {
      return row[key];
    }
  }

  return undefined;
}

function getDatePartsInTimezone(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);

  return { year, month, day };
}

function shiftDayKey(dayKey: string, days: number) {
  const [year, month, day] = dayKey.split("-").map((part) => Number(part));
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  const yyyy = String(utc.getUTCFullYear());
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function toDayKeyInTimezone(date: Date, timezone = DEFAULT_TIMEZONE) {
  const { year, month, day } = getDatePartsInTimezone(date, timezone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function resolveWindowDayKeys(now = new Date(), windowDays = DEFAULT_WINDOW_DAYS, timezone = DEFAULT_TIMEZONE) {
  const safeWindowDays = Math.max(1, windowDays);
  const startKey = toDayKeyInTimezone(now, timezone);
  const endKey = shiftDayKey(startKey, safeWindowDays - 1);

  const dayKeys: string[] = [];
  for (let i = 0; i < safeWindowDays; i += 1) {
    dayKeys.push(shiftDayKey(startKey, i));
  }

  return {
    startKey,
    endKey,
    dayKeys,
  };
}

export function mapWeatherRow(
  row: RawWeatherRow,
  canonicalizeLocationId?: (rawValue: string | null | undefined) => string | null,
): NormalizedWeatherRow | null {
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
    locationId: canonicalizeLocationId ? canonicalizeLocationId(locationRaw) : locationRaw,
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

export function parseWeatherRows(
  rows: RawWeatherRow[],
  canonicalizeLocationId?: (rawValue: string | null | undefined) => string | null,
) {
  return rows
    .map((row) => mapWeatherRow(row, canonicalizeLocationId))
    .filter((row): row is NormalizedWeatherRow => row !== null);
}

export function dedupeWeatherRows(rows: NormalizedWeatherRow[], timezone = DEFAULT_TIMEZONE) {
  const deduped = new Map<string, NormalizedWeatherRow>();

  for (const row of rows) {
    const key = `${row.locationId ?? "global"}|${toDayKeyInTimezone(row.date, timezone)}`;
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

function buildWeatherQueryCandidates(maxRows = DEFAULT_MAX_ROWS): WeatherQueryCandidate[] {
  const safeMaxRows = Math.max(100, maxRows);

  return [
    {
      source: "weather_forecasts",
      query: `select * from weather_forecasts order by forecast_date asc, fetched_at desc nulls last limit ${safeMaxRows}`,
    },
    {
      source: "weather_forecast",
      query: `select * from weather_forecast order by forecast_date asc, updated_at desc nulls last limit ${safeMaxRows}`,
    },
  ];
}

function normalizeDbRows(result: unknown) {
  if (Array.isArray(result)) {
    return result as RawWeatherRow[];
  }

  if (typeof result === "object" && result !== null && "rows" in result) {
    return (((result as { rows?: unknown }).rows ?? []) as RawWeatherRow[]);
  }

  return [] as RawWeatherRow[];
}

export async function loadWeatherRowsWithFallback(
  db: WeatherDbLike,
  options: Pick<WeatherQueryManagerOptions, "maxRows"> = {},
): Promise<WeatherLoadResult> {
  let hadQueryError = false;
  let lastErrorStatus: DbReadStatus | null = null;

  for (const candidate of buildWeatherQueryCandidates(options.maxRows)) {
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

export function pickWindowRows(
  rows: NormalizedWeatherRow[],
  options: {
    now?: Date;
    windowDays?: number;
    timezone?: string;
    includeHistoricalFallback?: boolean;
  } = {},
): WeatherWindowSelection {
  const timezone = options.timezone ?? DEFAULT_TIMEZONE;
  const windowDays = options.windowDays ?? DEFAULT_WINDOW_DAYS;
  const range = resolveWindowDayKeys(options.now, windowDays, timezone);
  const dayKeySet = new Set(range.dayKeys);

  const currentWindowRows = rows.filter((row) => dayKeySet.has(toDayKeyInTimezone(row.date, timezone)));

  if (currentWindowRows.length > 0) {
    return {
      windowRows: currentWindowRows,
      usedHistoricalFallback: false,
    };
  }

  if (!options.includeHistoricalFallback || rows.length === 0) {
    return {
      windowRows: [],
      usedHistoricalFallback: false,
    };
  }

  const latestDayKey = rows.reduce((latest, row) => {
    const dayKey = toDayKeyInTimezone(row.date, timezone);
    return latest === null || dayKey > latest ? dayKey : latest;
  }, null as string | null);

  if (!latestDayKey) {
    return {
      windowRows: [],
      usedHistoricalFallback: false,
    };
  }

  const historicalStart = shiftDayKey(latestDayKey, -(Math.max(1, windowDays) - 1));
  const historicalRows = rows.filter((row) => {
    const dayKey = toDayKeyInTimezone(row.date, timezone);
    return dayKey >= historicalStart && dayKey <= latestDayKey;
  });

  return {
    windowRows: historicalRows,
    usedHistoricalFallback: true,
  };
}

export function buildWeatherDiagnostics(
  rows: RawWeatherRow[],
  parsedRows: NormalizedWeatherRow[],
  source: WeatherDiagnostics["source"],
  options: {
    currentWindowRowCount?: number;
    queryError?: boolean;
  } = {},
): WeatherDiagnostics {
  return {
    source,
    fetchedRowCount: rows.length,
    parsedRowCount: parsedRows.length,
    currentWindowRowCount: options.currentWindowRowCount ?? 0,
    hasHistoricalRows: parsedRows.length > 0,
    queryError: options.queryError ?? false,
  };
}

export function resolveWeatherStatus(result: WeatherLoadResult, diagnostics: WeatherDiagnostics): WeatherDataStatus {
  if (result.status !== "ready") {
    return result.status;
  }

  if (diagnostics.fetchedRowCount === 0) {
    return "no_data";
  }

  if (diagnostics.parsedRowCount === 0) {
    return "schema_mismatch";
  }

  if (diagnostics.currentWindowRowCount === 0) {
    return "no_current_window";
  }

  return "ready";
}

export function buildWeatherNotice(status: WeatherDataStatus, diagnostics: WeatherDiagnostics) {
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

  if (status === "no_current_window") {
    return "พบข้อมูลพยากรณ์ในระบบ แต่ไม่มีแถวที่อยู่ในช่วงวันปัจจุบันถึงอีก 6 วัน";
  }

  return "ยังไม่พบข้อมูลพยากรณ์ในช่วง 7 วันจากวันปัจจุบัน";
}

export async function runWeatherQueryManager(
  db: WeatherDbLike,
  options: WeatherQueryManagerOptions = {},
): Promise<WeatherQueryManagerResult> {
  const timezone = options.timezone ?? DEFAULT_TIMEZONE;
  const loadResult = await loadWeatherRowsWithFallback(db, { maxRows: options.maxRows });
  const parsedRows = parseWeatherRows(loadResult.rows, options.canonicalizeLocationId);
  const dedupedRows = dedupeWeatherRows(parsedRows, timezone);
  const windowSelection = pickWindowRows(dedupedRows, {
    now: options.now,
    windowDays: options.windowDays,
    timezone,
    includeHistoricalFallback: options.includeHistoricalFallback,
  });

  const diagnostics = buildWeatherDiagnostics(loadResult.rows, parsedRows, loadResult.source, {
    currentWindowRowCount: windowSelection.windowRows.length,
    queryError: loadResult.hadQueryError,
  });

  const status = resolveWeatherStatus(loadResult, diagnostics);
  const notice = buildWeatherNotice(status, diagnostics);

  return {
    status,
    notice,
    diagnostics,
    parsedRows,
    dedupedRows,
  };
}
