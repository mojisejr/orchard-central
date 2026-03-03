"use server";

import { desc, eq, ilike, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { getDb } from "@/src/db/client";
import { activityLogs, recipeApplications, sprayingRecipes } from "@/src/db/schema";
import { buildFormulaBasedMetadata, formulaSchema, scaleFormulaByVolume } from "@/src/domain/formula";

type ParsedIngredientInput = {
  name: string;
  amount: number;
  unit: string;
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

export async function listSprayingRecipes(search?: string) {
  const db = getDb();

  if (!db) {
    return [];
  }

  const keyword = search?.trim();

  if (!keyword) {
    return db
      .select()
      .from(sprayingRecipes)
      .where(eq(sprayingRecipes.status, "active"))
      .orderBy(desc(sprayingRecipes.updatedAt))
      .limit(30);
  }

  return db
    .select()
    .from(sprayingRecipes)
    .where(
      or(
        ilike(sprayingRecipes.name, `%${keyword}%`),
        ilike(sprayingRecipes.objective, `%${keyword}%`),
        ilike(sprayingRecipes.note, `%${keyword}%`),
      ),
    )
    .orderBy(desc(sprayingRecipes.updatedAt))
    .limit(30);
}

export async function listRecentActivityLogs() {
  const db = getDb();

  if (!db) {
    return [];
  }

  return db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      status: activityLogs.status,
      metadata: activityLogs.metadata,
      createdAt: activityLogs.createdAt,
    })
    .from(activityLogs)
    .orderBy(desc(activityLogs.createdAt))
    .limit(20);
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

  await db.insert(sprayingRecipes).values({
    name,
    objective: objective || null,
    tags,
    ingredients,
    baseVolumeLiters: 200,
    note: note || null,
  });

  revalidatePath("/");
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

  const selectedFormula = await db
    .select()
    .from(sprayingRecipes)
    .where(eq(sprayingRecipes.id, formulaId))
    .limit(1);

  const recipe = selectedFormula[0];

  if (!recipe || recipe.status !== "active") {
    return;
  }

  const formula = formulaSchema.parse({
    id: recipe.id,
    name: recipe.name,
    baseVolumeLiters: recipe.baseVolumeLiters,
    ingredients: recipe.ingredients,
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
      action: metadata.action,
      context: metadata.context,
      note: metadata.note,
      metadata: {
        ...metadata,
        formula_name: formula.name,
        scaled_ingredients: scaledIngredients,
      },
    })
    .returning({ id: activityLogs.id });

  const insertedLog = insertedLogs[0];

  if (!insertedLog) {
    return;
  }

  await db.insert(recipeApplications).values({
    recipeType: "spray",
    recipeId: formulaId,
    activityLogId: insertedLog.id,
    plotSlug,
    baseVolumeLiters: formula.baseVolumeLiters,
    actualVolumeLiters,
    resultNote: note || null,
    metadata: {
      formula_name: formula.name,
    },
  });

  revalidatePath("/");
}
