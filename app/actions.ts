"use server";

import { desc, eq, ilike, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { getDb } from "@/src/db/client";
import { activityLogs, recipeApplications, sprayingRecipes } from "@/src/db/schema";
import { buildFormulaBasedMetadata, formulaSchema, scaleFormulaByVolume } from "@/src/domain/formula";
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
  details: unknown;
  notes: string | null;
  createdAt: Date;
};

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

export async function listRecentActivityLogs() {
  const db = getDb();

  if (!db) {
    return {
      items: [],
      status: "missing_env",
    } as DbListResult<ActivityLogListItem>;
  }

  try {
    const items = await db
      .select({
        id: activityLogs.id,
        activityType: activityLogs.activityType,
        plotName: activityLogs.plotName,
        details: activityLogs.details,
        notes: activityLogs.notes,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(20);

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
  const db = getDb();

  if (!db) {
    return;
  }

  const action = String(formData.get("action") ?? "spray");
  const plotSlug = String(formData.get("plotSlug") ?? "").trim();
  const formulaId = String(formData.get("formulaId") ?? "").trim();
  const actualVolumeLiters = Number(formData.get("actualVolumeLiters") ?? "0");
  const note = String(formData.get("note") ?? "").trim();

  if (!formulaId || !plotSlug || !Number.isFinite(actualVolumeLiters) || actualVolumeLiters <= 0) {
    return;
  }

  try {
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

    if (ingredients.length === 0) {
      return;
    }

    const formula = formulaSchema.parse({
      id: recipe.id,
      name: recipe.name,
      baseVolumeLiters: 200,
      ingredients,
    });

    const scaledIngredients = scaleFormulaByVolume(formula, actualVolumeLiters);
    const metadata = buildFormulaBasedMetadata({
      action: action === "fertilize" ? "fertilize" : action === "water" ? "water" : "spray",
      plotSlug,
      formulaId,
      actualVolumeLiters,
      baseVolumeLiters: formula.baseVolumeLiters,
      note: note || undefined,
    });

    const insertedLogs = await db
      .insert(activityLogs)
      .values({
        activityType: metadata.action,
        plotName: plotSlug,
        details: {
          formula_id: metadata.formula_id,
          base_volume: metadata.details.base_volume,
          actual_usage: metadata.details.actual_usage,
          context: metadata.context,
          formula_name: formula.name,
          scaled_ingredients: scaledIngredients,
        },
        notes: metadata.note,
        nextAction: {},
      })
      .returning({ id: activityLogs.id });

    const insertedLog = insertedLogs[0];

    if (!insertedLog) {
      return;
    }

    await db.insert(recipeApplications).values({
      recipeType: "spraying",
      recipeId: formulaId,
      plotName: plotSlug,
      amountUsed: `${actualVolumeLiters}L`,
      notes: note || null,
      appliedAt: new Date(),
    });

    revalidatePath("/");
  } catch (error) {
    console.error("createFormulaActivityLogAction failed", error);
  }
}
