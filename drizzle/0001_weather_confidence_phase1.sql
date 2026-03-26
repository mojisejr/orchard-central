SET search_path TO public;

-- Phase 1 migration blueprint for weather confidence loop.
-- Safe to run repeatedly in staging due to IF NOT EXISTS guards.

ALTER TABLE IF EXISTS weather_forecasts
  ADD COLUMN IF NOT EXISTS forecast_run_at timestamptz;

ALTER TABLE IF EXISTS weather_forecasts
  ADD COLUMN IF NOT EXISTS ingested_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS weather_forecasts
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'tmd';

ALTER TABLE IF EXISTS weather_forecasts
  ADD COLUMN IF NOT EXISTS source_version text;

ALTER TABLE IF EXISTS weather_forecasts
  ADD COLUMN IF NOT EXISTS ingest_key text;

-- PostgREST `on_conflict=ingest_key` requires a directly inferable unique target.
-- A partial unique index is not inferred here, so use a full unique index.
DROP INDEX IF EXISTS ux_weather_forecasts_ingest_key;

CREATE UNIQUE INDEX IF NOT EXISTS ux_weather_forecasts_ingest_key
  ON weather_forecasts (ingest_key);

CREATE INDEX IF NOT EXISTS idx_weather_forecasts_location_date_fetch
  ON weather_forecasts (location_id, forecast_date, fetched_at DESC);

CREATE INDEX IF NOT EXISTS idx_weather_forecasts_forecast_date_fetch
  ON weather_forecasts (forecast_date, fetched_at DESC);

CREATE TABLE IF NOT EXISTS weather_observations_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id text NOT NULL,
  observed_date date NOT NULL,
  rain_observed_mm numeric(8, 2) NOT NULL DEFAULT 0,
  source text NOT NULL,
  source_confidence numeric(5, 2) NOT NULL DEFAULT 1.00,
  raw_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_weather_observations_source
    CHECK (source IN ('activity_log', 'manual', 'gauge', 'external'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_weather_observations_loc_date_source
  ON weather_observations_daily (location_id, observed_date, source);

CREATE INDEX IF NOT EXISTS idx_weather_observations_loc_date
  ON weather_observations_daily (location_id, observed_date DESC);

CREATE TABLE IF NOT EXISTS weather_forecast_calibration_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id text NOT NULL,
  observed_date date NOT NULL,
  lead_day integer NOT NULL,
  predicted_rain_mm numeric(8, 2),
  observed_rain_mm numeric(8, 2),
  predicted_rain_flag boolean NOT NULL,
  observed_rain_flag boolean NOT NULL,
  hit boolean NOT NULL DEFAULT false,
  miss boolean NOT NULL DEFAULT false,
  false_alarm boolean NOT NULL DEFAULT false,
  correct_negative boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_weather_forecast_calibration_lead_day
    CHECK (lead_day >= 1 AND lead_day <= 7)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_weather_calibration_loc_date_lead
  ON weather_forecast_calibration_daily (location_id, observed_date, lead_day);

CREATE INDEX IF NOT EXISTS idx_weather_calibration_observed_date
  ON weather_forecast_calibration_daily (observed_date DESC);
