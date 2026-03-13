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

type RawWeatherRow = Record<string, unknown>;

export const DASHBOARD_PLOTS = ["แปลงพันธุ์ไม้", "สวนบ้าน", "สวนล่าง", "สวนมะขาม"] as const;

export type PlotDashboardCard = {
  plotName: string;
  watering: ActivityInsight;
  spraying: ActivityInsight;
  weatherDays: WeatherInsightDay[];
  drynessSummary: string;
};

export type PlotDashboardResult = {
  status: DbReadStatus;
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

function pickValue(row: RawWeatherRow, keys: string[]) {
  for (const key of keys) {
    if (key in row) {
      return row[key];
    }
  }

  return undefined;
}

function mapWeatherRow(row: RawWeatherRow) {
  const forecastDate = toDate(
    pickValue(row, ["forecast_date", "date", "forecast_at", "forecast_datetime", "timestamp"]),
  );

  if (!forecastDate) {
    return null;
  }

  const tempMaxC = toNumber(pickValue(row, ["temp_max_c", "max_temp_c", "temperature_max", "temp_max"]));
  const tempMinC = toNumber(pickValue(row, ["temp_min_c", "min_temp_c", "temperature_min", "temp_min"]));
  const tempMeanC =
    toNumber(pickValue(row, ["temp_c", "temperature_c", "temperature"])) ??
    (tempMaxC !== null && tempMinC !== null ? (tempMaxC + tempMinC) / 2 : null);
  const humidityPct = toNumber(pickValue(row, ["humidity_pct", "humidity", "rh_pct", "relative_humidity"]));
  const windKph = toNumber(pickValue(row, ["wind_kph", "wind_speed_kph", "wind", "wind_speed"]));
  const rainMm = toNumber(pickValue(row, ["rain_mm", "precip_mm", "precipitation_mm", "rainfall_mm"]));
  const condition =
    (pickValue(row, ["condition", "weather", "weather_text", "summary"]) as string | undefined) ?? "ไม่ระบุ";

  return {
    plotName: (pickValue(row, ["plot_name", "plot", "plot_slug", "zone_name", "garden_name"]) as string | undefined) ?? null,
    date: forecastDate,
    tempMaxC,
    tempMinC,
    humidityPct,
    windKph,
    rainMm,
    condition,
    vpdKpa: calculateVpdKpa(tempMeanC, humidityPct),
  };
}

async function loadRawWeatherRows() {
  const db = getDb();

  if (!db) {
    return {
      status: "missing_env" as DbReadStatus,
      rows: [] as RawWeatherRow[],
    };
  }

  const queries = [
    "select * from weather_forecast limit 400",
    "select * from weather_forecasts limit 400",
  ];

  for (const query of queries) {
    try {
      const result = await db.execute(sql.raw(query));
      const rows = Array.isArray(result)
        ? (result as RawWeatherRow[])
        : typeof result === "object" && result !== null && "rows" in result
          ? (((result as { rows?: unknown }).rows ?? []) as RawWeatherRow[])
          : [];

      return {
        status: "ready" as DbReadStatus,
        rows,
      };
    } catch {
      // Try next candidate table name.
    }
  }

  return {
    status: "db_query_failed" as DbReadStatus,
    rows: [] as RawWeatherRow[],
  };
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

function mapWeatherDays(rows: RawWeatherRow[], plotName: string): WeatherInsightDay[] {
  const mapped = rows
    .map(mapWeatherRow)
    .filter((row): row is NonNullable<ReturnType<typeof mapWeatherRow>> => row !== null);

  const globalRows = mapped.filter((row) => row.plotName === null);
  const plotRows = mapped.filter((row) => row.plotName === plotName);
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

  const cards = DASHBOARD_PLOTS.map((plotName) => {
    const weatherDays = mapWeatherDays(weatherResult.rows, plotName);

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
    cards,
  };
}
