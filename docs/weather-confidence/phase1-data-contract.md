# Weather Confidence Phase 1 Data Contract

Last Updated: 2026-03-15
Owner: orchard-central / oracle-ranger
Plan Ref: #orchard-weather-confidence-loop-refactor

## Purpose
Lock the ingestion and analytics contract before runtime refactor so forecast history is preserved and confidence scoring can be computed safely.

## Canonical Tables
- `weather_forecasts`: Forecast snapshots from TMD collector.
- `weather_observations_daily`: Actual observed rain by day and location.
- `weather_forecast_calibration_daily`: Daily reliability outputs by lead day.

## Required ID/Date Rules
- `location_id` must use hyphen format: `suan-ban`, `suan-lang`, `suan-makham`, `plant-shop`.
- `forecast_date` must be date-only (`YYYY-MM-DD`) in local orchard timeline.
- Every ingestion run must write `fetched_at` (source fetch time) and `ingested_at` (DB write time).

## weather_forecasts (Target Contract Additions)
New columns to add:
- `forecast_run_at` `timestamptz null`: model/run timestamp from provider payload if available.
- `ingested_at` `timestamptz not null default now()`: DB ingestion timestamp.
- `provider` `text not null default 'tmd'`: source provider label.
- `source_version` `text null`: payload/schema version from collector.
- `ingest_key` `text null`: idempotency key for exact-run de-duplication.

Existing columns that remain authoritative:
- `location_id`, `forecast_date`, `tc_max`, `tc_min`, `rh_percent`, `rain_mm`, `swdown`, `raw_json`, `fetched_at`.

## Ingestion Idempotency Policy
- `ingest_key` must be deterministic for same payload/run.
- Recommended formula:
  - `sha256(location_id + '|' + forecast_date + '|' + forecast_run_at + '|' + provider)`
- Same run replay must overwrite the exact same row via `ingest_key` uniqueness.
- Different run for same `location_id+forecast_date` must append as a new snapshot.

## Collector Write Policy
- Do not rely on blanket `merge-duplicates` without run-level uniqueness.
- Collector must send `provider`, `source_version`, and computed `ingest_key`.
- Collector must preserve one row per forecast day per run snapshot.

## weather_observations_daily (New Table Contract)
Purpose: ground truth rain record for calibration.

Columns:
- `id` uuid pk
- `location_id` text not null
- `observed_date` date not null
- `rain_observed_mm` numeric(8,2) not null default 0
- `source` text not null (`activity_log`, `manual`, `gauge`, `external`)
- `source_confidence` numeric(5,2) not null default 1.00
- `raw_json` jsonb not null default '{}'::jsonb
- `created_at` timestamptz not null default now()

Uniqueness:
- unique (`location_id`, `observed_date`, `source`)

## Calibration Output Contract
`weather_forecast_calibration_daily` must provide:
- `location_id`, `observed_date`, `lead_day`
- `predicted_rain_mm`, `observed_rain_mm`
- `predicted_rain_flag`, `observed_rain_flag`
- `hit`, `miss`, `false_alarm`, `correct_negative`
- `created_at`

## Phase 1 Acceptance Checks
- Contract approved and linked by app + bot workstreams.
- Migration SQL compiles and can run in dry-run checklist.
- Preflight checks clearly detect overwrite/duplicate risks before collector rollout.
