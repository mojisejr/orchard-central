import {
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  action: text("action").notNull(),
  status: text("status").notNull().default("active"),
  metadata: jsonb("metadata").notNull().default({}),
  context: text("context").notNull().default("manual_entry"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  voidedAt: timestamp("voided_at", { withTimezone: true }),
  voidReason: text("void_reason"),
});

export const fertilizerRecipes = pgTable("fertilizer_recipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  objective: text("objective"),
  tags: jsonb("tags").notNull().default([]),
  ingredients: jsonb("ingredients").notNull().default([]),
  baseVolumeLiters: integer("base_volume_liters").notNull().default(200),
  timesUsed: integer("times_used").notNull().default(0),
  avgEffectiveness: numeric("avg_effectiveness", { precision: 3, scale: 2 }),
  status: text("status").notNull().default("active"),
  version: integer("version").notNull().default(1),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  voidedAt: timestamp("voided_at", { withTimezone: true }),
  voidReason: text("void_reason"),
});

export const sprayingRecipes = pgTable("spraying_recipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  objective: text("objective"),
  tags: jsonb("tags").notNull().default([]),
  ingredients: jsonb("ingredients").notNull().default([]),
  baseVolumeLiters: integer("base_volume_liters").notNull().default(200),
  timesUsed: integer("times_used").notNull().default(0),
  avgEffectiveness: numeric("avg_effectiveness", { precision: 3, scale: 2 }),
  status: text("status").notNull().default("active"),
  version: integer("version").notNull().default(1),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  voidedAt: timestamp("voided_at", { withTimezone: true }),
  voidReason: text("void_reason"),
});

export const recipeApplications = pgTable("recipe_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipeType: text("recipe_type").notNull(),
  recipeId: uuid("recipe_id").notNull(),
  activityLogId: uuid("activity_log_id"),
  plotSlug: text("plot_slug").notNull(),
  baseVolumeLiters: integer("base_volume_liters").notNull().default(200),
  actualVolumeLiters: integer("actual_volume_liters").notNull(),
  effectivenessRating: integer("effectiveness_rating"),
  resultNote: text("result_note"),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
