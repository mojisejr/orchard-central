import { sql } from "drizzle-orm";

import { calculateVpdKpa } from "@/src/domain/dashboard-brief";
import type {
  DbReadStatus,
  NormalizedWeatherRow,
  RawWeatherRow,
  WeatherConfidenceBand,
  WeatherDataStatus,
  WeatherDbLike,
  WeatherDiagnostics,
  WeatherDiagnosticsReason,
  WeatherDriftMetrics,
  WeatherLoadResult,
  WeatherQueryCandidate,
  WeatherQueryManagerOptions,
  WeatherQueryMode,
  WeatherQueryManagerResult,
  WeatherSource,
  WeatherTrend3Run,
  WeatherWindowQuery,
  WeatherWindowSelection,
} from "@/src/server/weather/contracts";

const DEFAULT_TIMEZONE = "Asia/Bangkok";
const DEFAULT_WINDOW_DAYS = 7;
const DEFAULT_MAX_ROWS = 1200;

type ResolvedWeatherQuery = {
  mode: WeatherQueryMode;
  includeHistoricalFallback: boolean;
  windowDays: number;
  timezone: string;
  now: Date;
  maxRowsPerSource: number;
  locationIds: string[];
  includeGlobalRows: boolean;
  sourcePriority: WeatherSource[];
};

type WeatherCandidatePurpose = "window" | "historical_probe";

type WeatherQueryCandidateWithPurpose = WeatherQueryCandidate & {
  purpose: WeatherCandidatePurpose;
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

function round1(value: number) {
  return Number(value.toFixed(1));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function resolveSnapshotTime(row: NormalizedWeatherRow) {
  return row.fetchedAt?.getTime() ?? row.date.getTime();
}

function standardDeviation(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function resolveTrend3Run(values: number[]): WeatherTrend3Run {
  if (values.length < 3) {
    return "insufficient";
  }

  const latest = values[0] ?? 0;
  const prev = values[1] ?? 0;
  const older = values[2] ?? 0;
  const slopeA = latest - prev;
  const slopeB = prev - older;

  if (Math.abs(slopeA) < 0.5 && Math.abs(slopeB) < 0.5) {
    return "flat";
  }

  const avgSlope = (slopeA + slopeB) / 2;
  if (avgSlope > 0.7) {
    return "up";
  }

  if (avgSlope < -0.7) {
    return "down";
  }

  return "flat";
}

function resolveConfidenceBand(score: number, runCount: number): WeatherConfidenceBand {
  if (runCount < 2) {
    return "insufficient";
  }

  if (score >= 75) {
    return "high";
  }

  if (score >= 50) {
    return "medium";
  }

  return "low";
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

function escapeSqlLiteral(value: string) {
  return value.replace(/'/g, "''");
}

function normalizeLocationIds(locationIds: string[] | undefined) {
  if (!locationIds || locationIds.length === 0) {
    return [];
  }

  const safe = new Set<string>();
  for (const id of locationIds) {
    if (typeof id !== "string") {
      continue;
    }

    const trimmed = id.trim();
    if (!trimmed) {
      continue;
    }

    safe.add(trimmed.toLowerCase());
  }

  return [...safe];
}

function normalizeSourcePriority(sourcePriority: WeatherSource[] | undefined) {
  const defaultPriority: WeatherSource[] = ["weather_forecasts", "weather_forecast"];

  if (!sourcePriority || sourcePriority.length === 0) {
    return defaultPriority;
  }

  const seen = new Set<WeatherSource>();
  const normalized: WeatherSource[] = [];

  for (const source of sourcePriority) {
    if ((source === "weather_forecasts" || source === "weather_forecast") && !seen.has(source)) {
      seen.add(source);
      normalized.push(source);
    }
  }

  for (const source of defaultPriority) {
    if (!seen.has(source)) {
      normalized.push(source);
    }
  }

  return normalized;
}

function resolveQueryIntent(query: WeatherWindowQuery = {}): ResolvedWeatherQuery {
  const mode: WeatherQueryMode = query.mode ?? "current_window";
  const windowDays = Math.max(1, query.windowDays ?? DEFAULT_WINDOW_DAYS);

  return {
    mode,
    includeHistoricalFallback: query.includeHistoricalFallback ?? mode === "historical",
    windowDays,
    timezone: query.timezone ?? DEFAULT_TIMEZONE,
    now: query.now ?? new Date(),
    maxRowsPerSource: Math.max(100, query.maxRowsPerSource ?? DEFAULT_MAX_ROWS),
    locationIds: normalizeLocationIds(query.locationIds),
    includeGlobalRows: query.includeGlobalRows ?? true,
    sourcePriority: normalizeSourcePriority(query.sourcePriority),
  };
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

function buildSourceOrderBy(source: WeatherSource, mode: WeatherQueryMode) {
  if (source === "weather_forecasts") {
    return mode === "current_window"
      ? "forecast_date asc, fetched_at desc nulls last"
      : "forecast_date desc, fetched_at desc nulls last";
  }

  return mode === "current_window"
    ? "forecast_date asc, updated_at desc nulls last"
    : "forecast_date desc, updated_at desc nulls last";
}

function buildLocationWhereClause(locationIds: string[], includeGlobalRows: boolean) {
  if (locationIds.length === 0) {
    return "";
  }

  const quoted = locationIds.map((value) => `'${escapeSqlLiteral(value)}'`).join(", ");
  const inScope = `location_id in (${quoted})`;

  if (includeGlobalRows) {
    return ` and (${inScope} or location_id is null)`;
  }

  return ` and ${inScope}`;
}

function buildDateWhereClause(startKey: string, endKey: string) {
  return ` and forecast_date::date >= '${escapeSqlLiteral(startKey)}'::date and forecast_date::date <= '${escapeSqlLiteral(endKey)}'::date`;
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
  const solarRadiationWm2 = toNumber(
    pickValue(row, [
      "swdown",
      "solar_radiation",
      "shortwave_radiation",
      "solar_wm2",
      "solar_w_m2",
      "sunlight_wm2",
    ]),
  );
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
    solarRadiationWm2,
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

export function groupWeatherRowsByLocationDay(rows: NormalizedWeatherRow[], timezone = DEFAULT_TIMEZONE) {
  const grouped = new Map<string, NormalizedWeatherRow[]>();

  for (const row of rows) {
    const key = `${row.locationId ?? "global"}|${toDayKeyInTimezone(row.date, timezone)}`;
    const existing = grouped.get(key) ?? [];
    existing.push(row);
    grouped.set(key, existing);
  }

  for (const [key, groupedRows] of grouped.entries()) {
    grouped.set(
      key,
      [...groupedRows].sort((a, b) => resolveSnapshotTime(b) - resolveSnapshotTime(a)),
    );
  }

  return grouped;
}

export function buildDriftMetricsFromHistory(rowsForSameDay: NormalizedWeatherRow[]): WeatherDriftMetrics {
  const ordered = [...rowsForSameDay].sort((a, b) => resolveSnapshotTime(b) - resolveSnapshotTime(a));
  const latest3 = ordered.slice(0, 3);
  const rainSeries = latest3.map((row) => row.rainMm ?? 0);
  const latest = rainSeries[0] ?? 0;
  const previous = rainSeries[1] ?? latest;
  const deltaMm = latest3.length >= 2 ? latest - previous : 0;
  const volatility = latest3.length >= 2 ? standardDeviation(rainSeries) : 0;
  const trend3Run = resolveTrend3Run(rainSeries);

  let flipFlag = false;
  if (rainSeries.length >= 3) {
    const slopeA = (rainSeries[0] ?? 0) - (rainSeries[1] ?? 0);
    const slopeB = (rainSeries[1] ?? 0) - (rainSeries[2] ?? 0);
    flipFlag = slopeA * slopeB < 0 && Math.abs(slopeA) >= 0.5 && Math.abs(slopeB) >= 0.5;
  }

  const penaltyDelta = Math.min(35, Math.abs(deltaMm) * 3.5);
  const penaltyVolatility = Math.min(25, volatility * 4);
  const penaltyFlip = flipFlag ? 15 : 0;
  const rainBoost = latest >= 5 ? 8 : latest >= 1 ? 4 : 0;
  const samplePenalty = latest3.length < 2 ? 20 : 0;
  const score = round1(clamp(75 - penaltyDelta - penaltyVolatility - penaltyFlip - samplePenalty + rainBoost, 0, 100));
  const confidenceBand = resolveConfidenceBand(score, latest3.length);

  const reasons: string[] = [];
  if (latest3.length < 2) {
    reasons.push("ประวัติ run ยังน้อย");
  }
  if (flipFlag) {
    reasons.push("แนวโน้มสลับทิศทาง");
  }
  if (Math.abs(deltaMm) >= 2) {
    reasons.push(`delta ล่าสุด ${round1(deltaMm)} mm`);
  }
  if (volatility >= 2) {
    reasons.push(`volatility ${round1(volatility)} mm`);
  }
  if (reasons.length === 0) {
    reasons.push("แนวโน้มค่อนข้างคงที่");
  }

  return {
    deltaMmRun: round1(deltaMm),
    volatility3Run: round1(volatility),
    flipFlag,
    trend3Run,
    rainConfidencePct: score,
    confidenceBand,
    confidenceRationale: reasons.join(" | "),
  };
}

function buildWeatherQueryCandidates(intent: ResolvedWeatherQuery): WeatherQueryCandidateWithPurpose[] {
  const range = resolveWindowDayKeys(intent.now, intent.windowDays, intent.timezone);
  const sourceCandidates = intent.sourcePriority.map((source) => {
    const table = source;
    const orderByCurrent = buildSourceOrderBy(source, intent.mode);
    const locationClause = buildLocationWhereClause(intent.locationIds, intent.includeGlobalRows);
    const dateClause = intent.mode === "current_window" ? buildDateWhereClause(range.startKey, range.endKey) : "";

    return {
      source,
      purpose: "window" as const,
      query: `select * from ${table} where forecast_date is not null${dateClause}${locationClause} order by ${orderByCurrent} limit ${intent.maxRowsPerSource}`,
    };
  });

  if (intent.mode !== "current_window") {
    return sourceCandidates;
  }

  const historicalProbeLimit = Math.min(300, intent.maxRowsPerSource);
  const probeCandidates = intent.sourcePriority.map((source) => {
    const table = source;
    const locationClause = buildLocationWhereClause(intent.locationIds, intent.includeGlobalRows);
    const orderByHistorical = buildSourceOrderBy(source, "historical");

    return {
      source,
      purpose: "historical_probe" as const,
      query: `select * from ${table} where forecast_date is not null${locationClause} order by ${orderByHistorical} limit ${historicalProbeLimit}`,
    };
  });

  return [...sourceCandidates, ...probeCandidates];
}

function normalizeDbRows(result: unknown) {
  if (Array.isArray(result)) {
    return result as RawWeatherRow[];
  }

  if (typeof result === "object" && result !== null && "rows" in result) {
    return ((result as { rows?: unknown }).rows ?? []) as RawWeatherRow[];
  }

  return [] as RawWeatherRow[];
}

export async function loadWeatherRowsWithFallback(
  db: WeatherDbLike,
  query: WeatherWindowQuery = {},
): Promise<WeatherLoadResult> {
  const intent = resolveQueryIntent(query);
  let hadQueryError = false;
  let lastErrorStatus: DbReadStatus | null = null;
  const sourceAttempts: WeatherSource[] = [];

  for (const candidate of buildWeatherQueryCandidates(intent)) {
    sourceAttempts.push(candidate.source);

    if (candidate.purpose === "historical_probe" && hadQueryError && lastErrorStatus) {
      continue;
    }

    try {
      const result = await db.execute(sql.raw(candidate.query));
      const rows = normalizeDbRows(result);

      if (rows.length > 0) {
        return {
          status: "ready",
          rows,
          source: candidate.source,
          hadQueryError,
          sourceAttempts,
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
      sourceAttempts,
    };
  }

  return {
    status: "ready",
    rows: [],
    source: null,
    hadQueryError,
    sourceAttempts,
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

function mapStatusToReason(status: WeatherDataStatus, queryError: boolean): WeatherDiagnosticsReason {
  if (status === "db_auth_failed") {
    return "db_auth_failed";
  }

  if (status === "db_query_failed") {
    return "db_query_failed";
  }

  if (status === "ready") {
    return "ready";
  }

  if (status === "no_data" && queryError) {
    return "source_exhausted";
  }

  return status;
}

export function buildWeatherDiagnostics(
  rows: RawWeatherRow[],
  parsedRows: NormalizedWeatherRow[],
  source: WeatherDiagnostics["source"],
  options: {
    status?: WeatherDataStatus;
    mode?: WeatherQueryMode;
    now?: Date;
    windowDays?: number;
    timezone?: string;
    currentWindowRowCount?: number;
    queryError?: boolean;
    usedHistoricalFallback?: boolean;
    locationIds?: string[];
    includeGlobalRows?: boolean;
    sourceAttempts?: WeatherSource[];
  } = {},
): WeatherDiagnostics {
  const timezone = options.timezone ?? DEFAULT_TIMEZONE;
  const windowDays = Math.max(1, options.windowDays ?? DEFAULT_WINDOW_DAYS);
  const range = resolveWindowDayKeys(options.now, windowDays, timezone);
  const status = options.status ?? "ready";
  const queryError = options.queryError ?? false;

  return {
    source,
    fetchedRowCount: rows.length,
    parsedRowCount: parsedRows.length,
    currentWindowRowCount: options.currentWindowRowCount ?? 0,
    hasHistoricalRows: parsedRows.length > 0,
    queryError,
    reasonCode: mapStatusToReason(status, queryError),
    mode: options.mode ?? "current_window",
    windowStartKey: range.startKey,
    windowEndKey: range.endKey,
    usedHistoricalFallback: options.usedHistoricalFallback ?? false,
    locationIds: options.locationIds ?? [],
    includeGlobalRows: options.includeGlobalRows ?? true,
    sourceAttempts: options.sourceAttempts ?? [],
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
  switch (status) {
    case "ready":
      return null;
    case "missing_env":
      return "ยังไม่ได้ตั้งค่า DATABASE_URL ทำให้ดึงข้อมูลพยากรณ์อากาศไม่ได้";
    case "db_auth_failed":
      return "เชื่อมต่อฐานข้อมูลพยากรณ์ไม่สำเร็จ: รหัสผ่านไม่ถูกต้อง (auth failed)";
    case "db_query_failed":
      return "ดึงข้อมูลพยากรณ์ล้มเหลวจาก query/database endpoint กรุณาตรวจสอบสิทธิ์และเครือข่าย";
    case "schema_mismatch":
      return `พบข้อมูลพยากรณ์ ${diagnostics.fetchedRowCount} แถว แต่ parse ไม่ผ่าน schema ปัจจุบัน (source=${diagnostics.source ?? "unknown"})`;
    case "no_current_window":
      return "พบข้อมูลพยากรณ์ในระบบ แต่ไม่มีแถวที่อยู่ในช่วงวันปัจจุบันถึงอีก 6 วัน";
    case "no_data":
      return "ยังไม่พบข้อมูลพยากรณ์ในช่วง 7 วันจากวันปัจจุบัน";
    default:
      return "ยังไม่พบข้อมูลพยากรณ์ในช่วง 7 วันจากวันปัจจุบัน";
  }
}

export async function runWeatherQueryManager(
  db: WeatherDbLike,
  options: WeatherQueryManagerOptions = {},
): Promise<WeatherQueryManagerResult> {
  const intent = resolveQueryIntent(options);
  const loadResult = await loadWeatherRowsWithFallback(db, intent);
  const parsedRows = parseWeatherRows(loadResult.rows, options.canonicalizeLocationId);
  const dedupedRows = dedupeWeatherRows(parsedRows, intent.timezone);
  const windowSelection = pickWindowRows(dedupedRows, {
    now: intent.now,
    windowDays: intent.windowDays,
    timezone: intent.timezone,
    includeHistoricalFallback: intent.includeHistoricalFallback,
  });

  const status = resolveWeatherStatus(
    loadResult,
    buildWeatherDiagnostics(loadResult.rows, parsedRows, loadResult.source, {
      currentWindowRowCount: windowSelection.windowRows.length,
      queryError: loadResult.hadQueryError,
    }),
  );

  const diagnostics = buildWeatherDiagnostics(loadResult.rows, parsedRows, loadResult.source, {
    status,
    mode: intent.mode,
    now: intent.now,
    windowDays: intent.windowDays,
    timezone: intent.timezone,
    currentWindowRowCount: windowSelection.windowRows.length,
    queryError: loadResult.hadQueryError,
    usedHistoricalFallback: windowSelection.usedHistoricalFallback,
    locationIds: intent.locationIds,
    includeGlobalRows: intent.includeGlobalRows,
    sourceAttempts: loadResult.sourceAttempts,
  });

  const notice = buildWeatherNotice(status, diagnostics);

  return {
    status,
    notice,
    diagnostics,
    parsedRows,
    dedupedRows,
  };
}

export function forDashboardWeatherQuery(overrides: Partial<WeatherWindowQuery> = {}): WeatherWindowQuery {
  return {
    mode: "current_window",
    windowDays: DEFAULT_WINDOW_DAYS,
    timezone: DEFAULT_TIMEZONE,
    includeHistoricalFallback: false,
    includeGlobalRows: true,
    ...overrides,
  };
}

export function forHistoricalAnalysisQuery(overrides: Partial<WeatherWindowQuery> = {}): WeatherWindowQuery {
  return {
    mode: "historical",
    windowDays: DEFAULT_WINDOW_DAYS,
    timezone: DEFAULT_TIMEZONE,
    includeHistoricalFallback: true,
    includeGlobalRows: true,
    ...overrides,
  };
}
