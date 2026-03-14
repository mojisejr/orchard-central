import { describe, expect, it } from "vitest";

import { groupLogsByPlot } from "@/app/page";
import type { ActivityLogListItem } from "@/app/actions";

describe("home page canonical log grouping", () => {
  it("groups nursery aliases into สวนบ้าน and keeps newest-first ordering", () => {
    const logs: ActivityLogListItem[] = [
      {
        id: "log-1",
        activityType: "monitoring",
        plotName: "nursery",
        treeId: null,
        details: null,
        notes: null,
        nextAction: { status: "pending", message: "recheck" },
        createdAt: new Date("2026-03-14T09:00:00.000Z"),
      },
      {
        id: "log-2",
        activityType: "watering",
        plotName: "สวนบ้าน",
        treeId: null,
        details: null,
        notes: "latest",
        nextAction: null,
        createdAt: new Date("2026-03-14T10:00:00.000Z"),
      },
      {
        id: "log-3",
        activityType: "spraying",
        plotName: "unknown-plot",
        treeId: null,
        details: null,
        notes: null,
        nextAction: null,
        createdAt: new Date("2026-03-14T11:00:00.000Z"),
      },
    ];

    const grouped = groupLogsByPlot(logs, ["สวนบ้าน", "สวนล่าง"]);

    const homeLogs = grouped.get("สวนบ้าน") ?? [];
    const lowerLogs = grouped.get("สวนล่าง") ?? [];

    expect(homeLogs).toHaveLength(2);
    expect(homeLogs.map((item) => item.id)).toEqual(["log-2", "log-1"]);
    expect(lowerLogs).toHaveLength(0);
  });
});
