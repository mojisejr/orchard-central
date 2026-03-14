export type DbReadStatus = "ready" | "missing_env" | "db_auth_failed" | "db_query_failed";

export type WeatherDataStatus = DbReadStatus | "no_data" | "schema_mismatch" | "no_current_window";

export type WeatherSource = "weather_forecasts" | "weather_forecast";

export type RawWeatherRow = Record<string, unknown>;

export type NormalizedWeatherRow = {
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

export type WeatherDiagnostics = {
  source: WeatherSource | null;
  fetchedRowCount: number;
  parsedRowCount: number;
  currentWindowRowCount: number;
  hasHistoricalRows: boolean;
  queryError: boolean;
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
};

export type WeatherDbLike = {
  execute: (query: unknown) => Promise<unknown>;
};

export type WeatherQueryManagerOptions = {
  includeHistoricalFallback?: boolean;
  windowDays?: number;
  timezone?: string;
  maxRows?: number;
  now?: Date;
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
