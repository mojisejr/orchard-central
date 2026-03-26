import { describe, expect, it } from "vitest";
import { getTableName } from "drizzle-orm";

import {
  activityLogs,
  fertilizerRecipes,
  recipeApplications,
  sprayingRecipes,
  weatherForecasts,
} from "@/src/db/schema";

describe("schema alignment", () => {
  it("exports phase 1 core tables", () => {
    expect(getTableName(activityLogs)).toBe("activity_logs");
    expect(getTableName(fertilizerRecipes)).toBe("fertilizer_recipes");
    expect(getTableName(sprayingRecipes)).toBe("spraying_recipes");
    expect(getTableName(recipeApplications)).toBe("recipe_applications");
    expect(getTableName(weatherForecasts)).toBe("weather_forecast");
  });
});
