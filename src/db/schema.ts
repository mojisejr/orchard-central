import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const ACTIVITY_TYPES = ["spraying", "fertilizing", "watering", "monitoring", "pruning", "other"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const activityLogs = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  activityType: varchar("activity_type").notNull(),
  plotName: varchar("plot_name").notNull(),
  treeId: varchar("tree_id"),
  details: jsonb("details").notNull().default({}),
  notes: text("notes"),
  nextAction: jsonb("next_action").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const fertilizerRecipes = pgTable("fertilizer_recipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  recipeType: text("recipe_type"),
  ingredients: jsonb("ingredients").notNull().default([]),
  timesUsed: integer("times_used").notNull().default(0),
  effectivenessRating: numeric("effectiveness_rating", { precision: 3, scale: 2 }),
  effectivenessCount: integer("effectiveness_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  tags: text("tags").array(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sprayingRecipes = pgTable("spraying_recipes", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  recipeType: text("recipe_type"),
  chemicals: jsonb("chemicals").notNull().default([]),
  ppeRequired: text("ppe_required").array().notNull().default([]),
  safetyNotes: text("safety_notes"),
  timesUsed: integer("times_used").notNull().default(0),
  effectivenessRating: numeric("effectiveness_rating", { precision: 3, scale: 2 }),
  effectivenessCount: integer("effectiveness_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  tags: text("tags").array(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const recipeApplications = pgTable("recipe_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  recipeType: text("recipe_type").notNull(),
  recipeId: uuid("recipe_id").notNull(),
  plotName: text("plot_name").notNull(),
  amountUsed: text("amount_used"),
  notes: text("notes"),
  effectiveness: integer("effectiveness"),
  effectivenessNotes: text("effectiveness_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});

export const weatherForecasts = pgTable("weather_forecast", {
  id: uuid("id").defaultRandom().primaryKey(),
  plotName: varchar("plot_name"),
  forecastDate: timestamp("forecast_date", { withTimezone: true }).notNull(),
  condition: text("condition"),
  tempMaxC: numeric("temp_max_c", { precision: 5, scale: 2 }),
  tempMinC: numeric("temp_min_c", { precision: 5, scale: 2 }),
  humidityPct: numeric("humidity_pct", { precision: 5, scale: 2 }),
  windKph: numeric("wind_kph", { precision: 5, scale: 2 }),
  rainMm: numeric("rain_mm", { precision: 6, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const plotProfiles = pgTable("plot_profiles", {
  slug: varchar("slug").primaryKey(),
  nameTh: varchar("name_th").notNull(),
  lat: numeric("lat", { precision: 10, scale: 6 }),
  lon: numeric("lon", { precision: 10, scale: 6 }),
  stage: varchar("stage"),
  soilType: varchar("soil_type"),
  waterSource: varchar("water_source"),
  sensitivityDrought: integer("sensitivity_drought"),
  sensitivityFlood: integer("sensitivity_flood"),
  criticalAsset: varchar("critical_asset"),
  notes: text("notes"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
