export type DbReadStatus = "ready" | "missing_env" | "db_auth_failed" | "db_query_failed";

export type WeatherDataStatus = DbReadStatus | "no_data" | "schema_mismatch" | "no_current_window";

export type WeatherSource = "weather_forecasts" | "weather_forecast";

export type WeatherQueryMode = "current_window" | "historical";

export type WeatherTrend3Run = "up" | "down" | "flat" | "insufficient";

export type WeatherConfidenceBand = "high" | "medium" | "low" | "insufficient";

export type WeatherDriftMetrics = {
  deltaMmRun: number | null;
  volatility3Run: number | null;
  flipFlag: boolean;
  trend3Run: WeatherTrend3Run;
  rainConfidencePct: number;
  confidenceBand: WeatherConfidenceBand;
  confidenceRationale: string;
};

export type WeatherDiagnosticsReason =
  | "ready"
  | "missing_env"
  | "no_data"
  | "schema_mismatch"
  | "no_current_window"
  | "source_exhausted"
  | "db_auth_failed"
  | "db_query_failed";

export type RawWeatherRow = Record<string, unknown>;

export type NormalizedWeatherRow = {
  locationId: string | null;
  date: Date;
  tempMaxC: number | null;
  tempMinC: number | null;
  humidityPct: number | null;
  windKph: number | null;
  rainMm: number | null;
  solarRadiationWm2: number | null;
  condition: string;
  vpdKpa: number | null;
  fetchedAt: Date | null;
};

export type WeatherDiagnostics = {
  source: WeatherSource | null;
  fetchedRowCount: number;
  parsedRowCount: number;
  currentWindowRowCount: number;
  hasHistoricalRows: boolean;
  queryError: boolean;
  reasonCode: WeatherDiagnosticsReason;
  mode: WeatherQueryMode;
  windowStartKey: string;
  windowEndKey: string;
  usedHistoricalFallback: boolean;
  locationIds: string[];
  includeGlobalRows: boolean;
  sourceAttempts: WeatherSource[];
};

export type WeatherQueryCandidate = {
  source: WeatherSource;
  query: string;
};

export type WeatherLoadResult = {
  status: DbReadStatus;
  rows: RawWeatherRow[];
  source: WeatherSource | null;
  hadQueryError: boolean;
  sourceAttempts: WeatherSource[];
};

export type WeatherDbLike = {
  execute: (query: unknown) => Promise<unknown>;
};

export type WeatherWindowQuery = {
  mode?: WeatherQueryMode;
  includeHistoricalFallback?: boolean;
  windowDays?: number;
  timezone?: string;
  maxRowsPerSource?: number;
  now?: Date;
  locationIds?: string[];
  includeGlobalRows?: boolean;
  sourcePriority?: WeatherSource[];
};

export type WeatherQueryManagerOptions = WeatherWindowQuery & {
  canonicalizeLocationId?: (rawValue: string | null | undefined) => string | null;
};

export type WeatherWindowSelection = {
  windowRows: NormalizedWeatherRow[];
  usedHistoricalFallback: boolean;
};

export type WeatherQueryManagerResult = {
  status: WeatherDataStatus;
  notice: string | null;
  diagnostics: WeatherDiagnostics;
  parsedRows: NormalizedWeatherRow[];
  dedupedRows: NormalizedWeatherRow[];
};
