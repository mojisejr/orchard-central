-- Weather Confidence Preflight SQL
-- Run before deploying collector changes to verify data safety assumptions.

-- 1) Current schema visibility
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'weather_forecasts'
ORDER BY ordinal_position;

-- 2) Index/unique state
SELECT
  i.relname AS index_name,
  ix.indisunique AS is_unique,
  pg_get_expr(ix.indpred, ix.indrelid) AS index_predicate,
  pg_get_indexdef(ix.indexrelid) AS index_def
FROM pg_class t
JOIN pg_index ix ON t.oid = ix.indrelid
JOIN pg_class i ON i.oid = ix.indexrelid
WHERE t.relname = 'weather_forecasts'
ORDER BY i.relname;

-- 3) Duplicate profile by location/day
SELECT location_id, forecast_date, COUNT(*) AS row_count
FROM weather_forecasts
GROUP BY location_id, forecast_date
HAVING COUNT(*) > 1
ORDER BY row_count DESC, location_id, forecast_date
LIMIT 100;

-- 4) Freshness and volume in last 24h
SELECT
  MIN(fetched_at) AS min_fetched_at,
  MAX(fetched_at) AS max_fetched_at,
  COUNT(*) AS rows_last_24h
FROM weather_forecasts
WHERE fetched_at >= NOW() - INTERVAL '24 hours';

-- 5) Sanity sample for recent writes
SELECT id, location_id, forecast_date, rain_mm, fetched_at, created_at
FROM weather_forecasts
ORDER BY fetched_at DESC
LIMIT 50;
