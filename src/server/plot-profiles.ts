import { asc } from "drizzle-orm";

import { getDb } from "@/src/db/client";
import { plotProfiles } from "@/src/db/schema";

export type DbReadStatus = "ready" | "missing_env" | "db_auth_failed" | "db_query_failed";

export type PlotProfileItem = {
  slug: string;
  nameTh: string;
  lat: number | null;
  lon: number | null;
  stage: string | null;
  soilType: string | null;
  waterSource: string | null;
  sensitivityDrought: number | null;
  sensitivityFlood: number | null;
  criticalAsset: string | null;
  notes: string | null;
  updatedAt: Date;
};

export type PlotProfileListResult = {
  items: PlotProfileItem[];
  status: DbReadStatus;
  source: "database" | "fallback";
  notice: string | null;
};

function toNullableNumber(raw: unknown) {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }

  if (typeof raw === "string") {
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }

  return null;
}

function toDate(raw: unknown) {
  if (raw instanceof Date) {
    return raw;
  }

  if (typeof raw === "string" || typeof raw === "number") {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return new Date(0);
}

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

export function mapPlotProfileRowToItem(row: {
  slug: string;
  nameTh: string;
  lat: unknown;
  lon: unknown;
  stage: string | null;
  soilType: string | null;
  waterSource: string | null;
  sensitivityDrought: number | null;
  sensitivityFlood: number | null;
  criticalAsset: string | null;
  notes: string | null;
  updatedAt: unknown;
}): PlotProfileItem {
  return {
    slug: row.slug,
    nameTh: row.nameTh,
    lat: toNullableNumber(row.lat),
    lon: toNullableNumber(row.lon),
    stage: row.stage,
    soilType: row.soilType,
    waterSource: row.waterSource,
    sensitivityDrought: row.sensitivityDrought,
    sensitivityFlood: row.sensitivityFlood,
    criticalAsset: row.criticalAsset,
    notes: row.notes,
    updatedAt: toDate(row.updatedAt),
  };
}

const fallbackProfiles: PlotProfileItem[] = [
  {
    slug: "plant_shop",
    nameTh: "แปลงพันธุ์ไม้",
    lat: 12.552967,
    lon: 102.155557,
    stage: "seedling",
    soilType: "loamy_sandy",
    waterSource: "clean_mountain",
    sensitivityDrought: 9,
    sensitivityFlood: 5,
    criticalAsset: "showcase",
    notes: "ต้นกล้าอ่อนแอ ห้ามแห้ง ห้ามแฉะเกิน [FALLBACK]",
    updatedAt: new Date("2026-03-14T15:44:00.000Z"),
  },
  {
    slug: "suan_ban",
    nameTh: "สวนบ้าน",
    lat: 12.552967,
    lon: 102.155557,
    stage: "fruit_set",
    soilType: "loamy_sandy",
    waterSource: "clean_mountain",
    sensitivityDrought: 9,
    sensitivityFlood: 3,
    criticalAsset: "showcase",
    notes: "หน้าร้าน/จุดรับแขก ห้ามโทรมเด็ดขาด (Nursery Zone) [FALLBACK]",
    updatedAt: new Date("2026-03-14T15:44:00.000Z"),
  },
  {
    slug: "suan_lang",
    nameTh: "สวนล่าง",
    lat: 12.546194,
    lon: 102.14001,
    stage: "fruit_set",
    soilType: "clayey_filled",
    waterSource: "normal",
    sensitivityDrought: 4,
    sensitivityFlood: 8,
    criticalAsset: "mangosteen",
    notes: "ปราการด่านสุดท้าย (The Fortress). ถึกทน แต่ระวังน้ำท่วม [FALLBACK]",
    updatedAt: new Date("2026-03-14T15:44:00.000Z"),
  },
  {
    slug: "suan_makham",
    nameTh: "สวนมะขาม",
    lat: 12.658602,
    lon: 102.204633,
    stage: "fruit_set",
    soilType: "sandy",
    waterSource: "high_manganese_iron",
    sensitivityDrought: 10,
    sensitivityFlood: 2,
    criticalAsset: "durian",
    notes:
      "ปัดดอก (Hand Pollination) เมื่อ 2026-01-30. นับไปอีก 110 วันจะแก่ (2026-05-20). แจ้งเตือน 2026-05-15.",
    updatedAt: new Date("2026-03-14T15:44:00.000Z"),
  },
];

export async function listPlotProfiles(): Promise<PlotProfileListResult> {
  const db = getDb();

  if (!db) {
    return {
      items: fallbackProfiles,
      status: "missing_env",
      source: "fallback",
      notice: "ยังไม่ได้ตั้งค่า DATABASE_URL จึงแสดงข้อมูลแปลงจาก fallback profile",
    };
  }

  try {
    const rows = await db
      .select({
        slug: plotProfiles.slug,
        nameTh: plotProfiles.nameTh,
        lat: plotProfiles.lat,
        lon: plotProfiles.lon,
        stage: plotProfiles.stage,
        soilType: plotProfiles.soilType,
        waterSource: plotProfiles.waterSource,
        sensitivityDrought: plotProfiles.sensitivityDrought,
        sensitivityFlood: plotProfiles.sensitivityFlood,
        criticalAsset: plotProfiles.criticalAsset,
        notes: plotProfiles.notes,
        updatedAt: plotProfiles.updatedAt,
      })
      .from(plotProfiles)
      .orderBy(asc(plotProfiles.slug));

    return {
      items: rows.map(mapPlotProfileRowToItem),
      status: "ready",
      source: "database",
      notice: null,
    };
  } catch (error) {
    console.error("listPlotProfiles failed", error);
    const status = mapDbErrorToStatus(error);

    return {
      items: fallbackProfiles,
      status,
      source: "fallback",
      notice:
        status === "db_auth_failed"
          ? "เชื่อมต่อฐานข้อมูล plot_profiles ไม่สำเร็จ: รหัสผ่านไม่ถูกต้อง (auth failed)"
          : "อ่านข้อมูล plot_profiles ไม่สำเร็จ จึงแสดง fallback profile ชั่วคราว",
    };
  }
}
