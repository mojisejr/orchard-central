export const DASHBOARD_PLOTS = ["สวนบ้าน", "สวนล่าง", "สวนมะขาม"] as const;

type DashboardPlotName = (typeof DASHBOARD_PLOTS)[number];

const PLOT_NAME_ALIASES: Record<DashboardPlotName, string[]> = {
  สวนบ้าน: [
    "สวนบ้าน",
    "suan-ban",
    "suan_ban",
    "home-garden",
    "home_garden",
    "แปลงพันธุ์ไม้",
    "praeng_phun",
    "praeng-phun",
    "pang-phan-mai",
    "pang_phan_mai",
    "plant-variety-plot",
    "plant_variety_plot",
    "nursery",
  ],
  สวนล่าง: ["สวนล่าง", "suan-lang", "suan_lang", "lower-garden", "lower_garden"],
  สวนมะขาม: ["สวนมะขาม", "suan-makham", "suan_makham", "tamarind-garden", "tamarind_garden"],
};

const PLOT_TOKEN_TO_DISPLAY_NAME = new Map<string, DashboardPlotName>();

for (const [displayName, aliases] of Object.entries(PLOT_NAME_ALIASES) as Array<[DashboardPlotName, string[]]>) {
  PLOT_TOKEN_TO_DISPLAY_NAME.set(normalizePlotToken(displayName), displayName);

  for (const alias of aliases) {
    PLOT_TOKEN_TO_DISPLAY_NAME.set(normalizePlotToken(alias), displayName);
  }
}

function normalizePlotToken(value: string) {
  return value.trim().toLowerCase().replace(/[_\s]+/g, "-");
}

export function resolveCanonicalPlotName(rawValue: string | null | undefined) {
  if (!rawValue || !rawValue.trim()) {
    return null;
  }

  return PLOT_TOKEN_TO_DISPLAY_NAME.get(normalizePlotToken(rawValue)) ?? null;
}

export function resolvePlotNameAliases(rawValue: string | null | undefined) {
  const canonicalPlotName = resolveCanonicalPlotName(rawValue);

  if (!canonicalPlotName) {
    return null;
  }

  return Array.from(new Set([canonicalPlotName, ...PLOT_NAME_ALIASES[canonicalPlotName]]));
}

export const ACCEPTED_ACTIVITY_PLOT_NAMES = Array.from(
  new Set(
    Object.values(PLOT_NAME_ALIASES)
      .flat()
      .concat([...DASHBOARD_PLOTS]),
  ),
);
