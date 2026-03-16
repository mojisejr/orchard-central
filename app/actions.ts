"use server";

import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getDb } from "@/src/db/client";
import { activityLogs, recipeApplications, sprayingRecipes } from "@/src/db/schema";
import { normalizeRecentActivityLogQuery, type ListRecentActivityLogsParams } from "@/src/domain/activity-log-query";
import { buildFormulaBasedMetadata, formulaSchema, scaleFormulaByVolume } from "@/src/domain/formula";
import { buildNextActionPayload } from "@/src/domain/next-action";
import { resolvePlotNameAliases } from "@/src/domain/plot-aliases";
import { markNextActionDone, parsePendingNextActionPayload, snoozeNextAction } from "@/src/domain/pending-next-action";
import { mapChemicalsToFormulaIngredients, type ParsedIngredientInput } from "@/src/domain/recipe";

type DbReadStatus = "ready" | "missing_env" | "db_auth_failed" | "db_query_failed";

export type DbListResult<T> = {
  items: T[];
  status: DbReadStatus;
};

export type SprayingRecipeListItem = {
  id: string;
  name: string;
  description: string | null;
  recipeType: string | null;
  chemicals: unknown;
  timesUsed: number;
  isActive: boolean;
  tags: string[] | null;
  updatedAt: Date;
};

export type ActivityLogListItem = {
  id: string;
  activityType: string;
  plotName: string;
  treeId: string | null;
  details: unknown;
  notes: string | null;
  nextAction: unknown;
  createdAt: Date;
};

export type PendingNextActionListItem = {
  id: string;
  activityType: string;
  plotName: string;
  notes: string | null;
  nextAction: unknown;
  createdAt: Date;
};


const activityTypeSchema = z.enum(["spraying", "fertilizing", "watering", "monitoring", "pruning", "other"]);

function normalizeLegacyAction(raw: string) {
  if (raw === "spray") {
    return "spraying";
  }

  if (raw === "fertilize") {
    return "fertilizing";
  }

  if (raw === "water") {
    return "watering";
  }

  return raw;
}

function parsePositiveNumber(raw: FormDataEntryValue | null) {
  const value = Number(raw ?? "");

  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }

  return value;
}

function parseTags(raw: string) {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseIngredients(raw: string): ParsedIngredientInput[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [namePart, amountPart, unitPart] = line.split("|").map((item) => item.trim());

      return {
        name: namePart,
        amount: Number(amountPart),
        unit: unitPart,
      };
    })
    .filter((item) => item.name && item.unit && Number.isFinite(item.amount) && item.amount > 0);
}

function formatDateYmd(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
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

export async function listSprayingRecipes(search?: string) {
  const db = getDb();

  if (!db) {
    return {
      items: [],
      status: "missing_env",
    } as DbListResult<SprayingRecipeListItem>;
  }

  try {
    const keyword = search?.trim();

    if (!keyword) {
      const items = await db
        .select({
          id: sprayingRecipes.id,
          name: sprayingRecipes.name,
          description: sprayingRecipes.description,
          recipeType: sprayingRecipes.recipeType,
          chemicals: sprayingRecipes.chemicals,
          timesUsed: sprayingRecipes.timesUsed,
          isActive: sprayingRecipes.isActive,
          tags: sprayingRecipes.tags,
          updatedAt: sprayingRecipes.updatedAt,
        })
        .from(sprayingRecipes)
        .where(eq(sprayingRecipes.isActive, true))
        .orderBy(desc(sprayingRecipes.updatedAt))
        .limit(30);

      return {
        items,
        status: "ready",
      } as DbListResult<SprayingRecipeListItem>;
    }

    const items = await db
      .select({
        id: sprayingRecipes.id,
        name: sprayingRecipes.name,
        description: sprayingRecipes.description,
        recipeType: sprayingRecipes.recipeType,
        chemicals: sprayingRecipes.chemicals,
        timesUsed: sprayingRecipes.timesUsed,
        isActive: sprayingRecipes.isActive,
        tags: sprayingRecipes.tags,
        updatedAt: sprayingRecipes.updatedAt,
      })
      .from(sprayingRecipes)
      .where(
        or(
          ilike(sprayingRecipes.name, `%${keyword}%`),
          ilike(sprayingRecipes.description, `%${keyword}%`),
        ),
      )
      .orderBy(desc(sprayingRecipes.updatedAt))
      .limit(30);

    return {
      items,
      status: "ready",
    } as DbListResult<SprayingRecipeListItem>;
  } catch (error) {
    console.error("listSprayingRecipes failed", error);

    return {
      items: [],
      status: mapDbErrorToStatus(error),
    } as DbListResult<SprayingRecipeListItem>;
  }
}

export async function listRecentActivityLogs(params: ListRecentActivityLogsParams = {}) {
  const db = getDb();

  if (!db) {
    return {
      items: [],
      status: "missing_env",
    } as DbListResult<ActivityLogListItem>;
  }

  try {
    const normalized = normalizeRecentActivityLogQuery(params);
    const filters = [];

    if (normalized.plotName) {
      const acceptedPlotNames = resolvePlotNameAliases(normalized.plotName);

      if (acceptedPlotNames) {
        filters.push(inArray(activityLogs.plotName, acceptedPlotNames));
      } else {
        // Keep compatibility for unknown free-text values while canonical plots use exact alias matching.
        filters.push(ilike(activityLogs.plotName, `%${normalized.plotName}%`));
      }
    }

    if (normalized.dateStart) {
      filters.push(gte(activityLogs.createdAt, normalized.dateStart));
    }

    if (normalized.dateEnd) {
      filters.push(lte(activityLogs.createdAt, normalized.dateEnd));
    }

    const baseQuery = db
      .select({
        id: activityLogs.id,
        activityType: activityLogs.activityType,
        plotName: activityLogs.plotName,
        treeId: activityLogs.treeId,
        details: activityLogs.details,
        notes: activityLogs.notes,
        nextAction: activityLogs.nextAction,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs);
    const orderByCreatedAt = normalized.sort === "asc" ? asc(activityLogs.createdAt) : desc(activityLogs.createdAt);

    const items =
      filters.length > 0
        ? await baseQuery.where(and(...filters)).orderBy(orderByCreatedAt).limit(normalized.limit)
        : await baseQuery.orderBy(orderByCreatedAt).limit(normalized.limit);

    return {
      items,
      status: "ready",
    } as DbListResult<ActivityLogListItem>;
  } catch (error) {
    console.error("listRecentActivityLogs failed", error);

    return {
      items: [],
      status: mapDbErrorToStatus(error),
    } as DbListResult<ActivityLogListItem>;
  }
}

export async function listPendingNextActions() {
  const db = getDb();

  if (!db) {
    return {
      items: [],
      status: "missing_env",
    } as DbListResult<PendingNextActionListItem>;
  }

  try {
    const todayYmd = formatDateYmd(new Date());
    const items = await db
      .select({
        id: activityLogs.id,
        activityType: activityLogs.activityType,
        plotName: activityLogs.plotName,
        notes: activityLogs.notes,
        nextAction: activityLogs.nextAction,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .where(
        and(
          eq(sql<string>`${activityLogs.nextAction} ->> 'status'`, "pending"),
          lte(sql<string>`${activityLogs.nextAction} ->> 'trigger_date'`, todayYmd),
        ),
      )
      .orderBy(desc(activityLogs.createdAt))
      .limit(20);

    return {
      items,
      status: "ready",
    } as DbListResult<PendingNextActionListItem>;
  } catch (error) {
    console.error("listPendingNextActions failed", error);

    return {
      items: [],
      status: mapDbErrorToStatus(error),
    } as DbListResult<PendingNextActionListItem>;
  }
}

export async function markPendingNextActionDoneAction(formData: FormData) {
  const db = getDb();

  if (!db) {
    return;
  }

  const logId = String(formData.get("logId") ?? "").trim();

  if (!logId) {
    return;
  }

  try {
    const rows = await db
      .select({
        id: activityLogs.id,
        nextAction: activityLogs.nextAction,
      })
      .from(activityLogs)
      .where(eq(activityLogs.id, logId))
      .limit(1);

    const row = rows[0];

    if (!row) {
      return;
    }

    const nextAction = markNextActionDone(row.nextAction);
    const parsed = parsePendingNextActionPayload(nextAction);

    if (!parsed) {
      return;
    }

    await db
      .update(activityLogs)
      .set({
        nextAction,
        updatedAt: new Date(),
      })
      .where(eq(activityLogs.id, logId));

    revalidatePath("/");
  } catch (error) {
    console.error("markPendingNextActionDoneAction failed", error);
  }
}

export async function snoozePendingNextActionAction(formData: FormData) {
  const db = getDb();

  if (!db) {
    return;
  }

  const logId = String(formData.get("logId") ?? "").trim();
  const daysRaw = Number(formData.get("days") ?? 1);
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.floor(daysRaw) : 1;

  if (!logId) {
    return;
  }

  try {
    const rows = await db
      .select({
        id: activityLogs.id,
        nextAction: activityLogs.nextAction,
      })
      .from(activityLogs)
      .where(eq(activityLogs.id, logId))
      .limit(1);

    const row = rows[0];

    if (!row) {
      return;
    }

    const nextAction = snoozeNextAction(row.nextAction, days);
    const parsed = parsePendingNextActionPayload(nextAction);

    if (!parsed) {
      return;
    }

    await db
      .update(activityLogs)
      .set({
        nextAction,
        updatedAt: new Date(),
      })
      .where(eq(activityLogs.id, logId));

    revalidatePath("/");
  } catch (error) {
    console.error("snoozePendingNextActionAction failed", error);
  }
}

export async function createSprayingRecipeAction(formData: FormData) {
  const db = getDb();

  if (!db) {
    return;
  }

  const name = String(formData.get("name") ?? "").trim();
  const objective = String(formData.get("objective") ?? "").trim();
  const tags = parseTags(String(formData.get("tags") ?? ""));
  const ingredients = parseIngredients(String(formData.get("ingredients") ?? ""));
  const note = String(formData.get("note") ?? "").trim();

  if (!name || ingredients.length === 0) {
    return;
  }

  try {
    await db.insert(sprayingRecipes).values({
      name,
      description: objective || null,
      recipeType: "mixed",
      chemicals: ingredients,
      ppeRequired: ["mask"],
      tags,
      isActive: true,
      safetyNotes: note || null,
    });

    revalidatePath("/");
  } catch (error) {
    console.error("createSprayingRecipeAction failed", error);
  }
}

export async function createFormulaActivityLogAction(formData: FormData) {
  return createActivityLogAction(formData);
}

export async function createActivityLogAction(formData: FormData) {
  const db = getDb();

  if (!db) {
    return;
  }

  const requestedType = normalizeLegacyAction(String(formData.get("activityType") ?? formData.get("action") ?? ""));
  const parsedActivityType = activityTypeSchema.safeParse(requestedType);
  const plotName = String(formData.get("plotName") ?? formData.get("plotSlug") ?? "").trim();
  const treeId = String(formData.get("treeId") ?? "").trim();
  const mode = String(formData.get("mode") ?? "recipe").trim();
  const formulaId = String(formData.get("formulaId") ?? "").trim();
  const rawAmount =
    parsePositiveNumber(formData.get("actualVolumeLiters")) ??
    parsePositiveNumber(formData.get("volumeLiters"));
  const method = String(formData.get("method") ?? "").trim();
  const fertilizerType = String(formData.get("fertilizerType") ?? "").trim();
  const durationMinutes = parsePositiveNumber(formData.get("durationMinutes"));
  const wateringSource = String(formData.get("wateringSource") ?? "irrigation").trim() === "rain" ? "rain" : "irrigation";
  const manualChemicals = parseIngredients(String(formData.get("manualChemicals") ?? ""));
  const note = String(formData.get("note") ?? "").trim();
  const nextActionType = String(formData.get("nextActionType") ?? "none").trim();
  const targetDays = parsePositiveNumber(formData.get("targetDays"));
  const warningDays = parsePositiveNumber(formData.get("warningDays"));
  const customDate = String(formData.get("customDate") ?? "").trim();
  const nextActionMessage = String(formData.get("nextActionMessage") ?? "").trim();

  if (!parsedActivityType.success || !plotName) {
    return;
  }

  const activityType = parsedActivityType.data;

  try {
    let details: Record<string, unknown> = {};
    const sprayingVolumeLiters = rawAmount ?? 200;
    const fertilizerAmountKg = rawAmount ?? 200;
    const nextAction = buildNextActionPayload(
      {
        type: nextActionType,
        targetDays,
        warningDays,
        customDate,
        message: nextActionMessage || note || "ติดตามผลกิจกรรมสวน",
      },
      new Date(),
    );

    if (activityType === "spraying" && mode !== "manual" && formulaId) {
      const selectedFormula = await db
        .select({
          id: sprayingRecipes.id,
          name: sprayingRecipes.name,
          chemicals: sprayingRecipes.chemicals,
        })
        .from(sprayingRecipes)
        .where(eq(sprayingRecipes.id, formulaId))
        .limit(1);

      const recipe = selectedFormula[0];

      if (!recipe) {
        return;
      }

      const ingredients = mapChemicalsToFormulaIngredients(recipe.chemicals);
      const formula = formulaSchema.parse({
        id: recipe.id,
        name: recipe.name,
        baseVolumeLiters: 200,
        ingredients: ingredients.length > 0 ? ingredients : [{ name: recipe.name, amount: 1, unit: "set" }],
      });

      const scaledIngredients =
        ingredients.length > 0
          ? scaleFormulaByVolume(formula, sprayingVolumeLiters)
          : [{ name: recipe.name, amount: 1, unit: "set" }];
      const metadata = buildFormulaBasedMetadata({
        action: "spray",
        plotSlug: plotName,
        formulaId,
        actualVolumeLiters: sprayingVolumeLiters,
        baseVolumeLiters: formula.baseVolumeLiters,
        note: note || undefined,
      });

      details = {
        method: "spray",
        volume: `${sprayingVolumeLiters}L`,
        chemicals: scaledIngredients,
        formula_id: metadata.formula_id,
        formula_name: formula.name,
        base_volume: metadata.details.base_volume,
        actual_usage: metadata.details.actual_usage,
        context: metadata.context,
      };

      await db.insert(recipeApplications).values({
        recipeType: "spraying",
        recipeId: formulaId,
        plotName,
        amountUsed: `${sprayingVolumeLiters}L`,
        notes: note || null,
        appliedAt: new Date(),
      });
    } else {
      if (activityType === "spraying") {
        details = {
          method: method || "spray",
          volume: `${sprayingVolumeLiters}L`,
          chemicals: manualChemicals,
          context: "manual",
        };
      }

      if (activityType === "fertilizing") {
        details = {
          method: method || "soil",
          fertilizer_type: fertilizerType || null,
          amount_kg: fertilizerAmountKg,
          unit: "kg",
          context: "manual",
        };
      }

      if (activityType === "watering") {
        details = {
          method: wateringSource,
          watering_source: wateringSource,
          duration_minutes: durationMinutes,
          context: "manual",
        };
      }

      if (activityType === "monitoring") {
        details = {
          method: method || "observe",
          context: "manual",
        };
      }

      if (activityType === "pruning") {
        details = {
          method: method || "prune",
          context: "manual",
        };
      }

      if (activityType === "other") {
        details = {
          method: method || "other",
          context: "manual",
        };
      }
    }

    const insertedLogs = await db
      .insert(activityLogs)
      .values({
        activityType,
        plotName,
        treeId: treeId || null,
        details,
        notes: note || null,
        nextAction,
      })
      .returning({ id: activityLogs.id });

    const insertedLog = insertedLogs[0];

    if (!insertedLog) {
      return;
    }

    revalidatePath("/");
  } catch (error) {
    console.error("createActivityLogAction failed", error);
  }
}
