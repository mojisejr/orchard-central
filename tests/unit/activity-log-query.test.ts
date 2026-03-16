import { beforeEach, describe, expect, it, vi } from "vitest";

import { listRecentActivityLogs } from "@/app/actions";
import { normalizeRecentActivityLogQuery } from "@/src/domain/activity-log-query";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const { getDbMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
}));

vi.mock("@/src/db/client", () => ({
  getDb: () => getDbMock(),
}));

type QueryRecorder = {
  whereCalls: number;
  limitArg: number | null;
  orderByCalls: number;
};

function createMockDb(rows: unknown[] = []) {
  const recorder: QueryRecorder = {
    whereCalls: 0,
    limitArg: null,
    orderByCalls: 0,
  };

  const query: {
    from: ReturnType<typeof vi.fn>;
    where: ReturnType<typeof vi.fn>;
    orderBy: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
  } = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
  };

  query.from.mockImplementation(() => query);
  query.where.mockImplementation(() => {
    recorder.whereCalls += 1;
    return query;
  });
  query.orderBy.mockImplementation(() => {
    recorder.orderByCalls += 1;
    return query;
  });
  query.limit.mockImplementation(async (value: number) => {
    recorder.limitArg = value;
    return rows;
  });

  const db = {
    select: vi.fn(() => query),
  };

  return {
    db,
    recorder,
  };
}

describe("recent activity log query contract", () => {
  beforeEach(() => {
    getDbMock.mockReset();
  });

  it("normalizes defaults and invalid params safely", () => {
    const normalized = normalizeRecentActivityLogQuery({
      plotName: "   ",
      sort: "desc",
      dateStart: "2026-13-40",
      dateEnd: "bad-date",
      limit: -5,
    });

    expect(normalized.plotName).toBeNull();
    expect(normalized.sort).toBe("desc");
    expect(normalized.dateStart).toBeNull();
    expect(normalized.dateEnd).toBeNull();
    expect(normalized.limit).toBe(1);
  });

  it("normalizes date boundaries and clamps large limits", () => {
    const normalized = normalizeRecentActivityLogQuery({
      plotName: "สวนบ้าน",
      sort: "asc",
      dateStart: "2026-03-10",
      dateEnd: "2026-03-12",
      limit: 999,
    });

    expect(normalized.plotName).toBe("สวนบ้าน");
    expect(normalized.sort).toBe("asc");
    expect(normalized.limit).toBe(100);
    expect(normalized.dateStart).not.toBeNull();
    expect(normalized.dateEnd).not.toBeNull();
    expect(normalized.dateStart?.toISOString()).toBe("2026-03-09T17:00:00.000Z");
    expect(normalized.dateEnd?.toISOString()).toBe("2026-03-12T16:59:59.999Z");
  });

  it("normalizes inverted date ranges by swapping boundaries", () => {
    const normalized = normalizeRecentActivityLogQuery({
      dateStart: "2026-03-12",
      dateEnd: "2026-03-10",
    });

    expect(normalized.dateStart?.toISOString()).toBe("2026-03-09T17:00:00.000Z");
    expect(normalized.dateEnd?.toISOString()).toBe("2026-03-12T16:59:59.999Z");
  });

  it("keeps backward-compatible behavior when no params are provided", async () => {
    const { db, recorder } = createMockDb([]);
    getDbMock.mockReturnValue(db);

    const result = await listRecentActivityLogs();

    expect(result.status).toBe("ready");
    expect(result.items).toEqual([]);
    expect(recorder.whereCalls).toBe(0);
    expect(recorder.limitArg).toBe(20);
    expect(recorder.orderByCalls).toBe(1);
  });

  it("supports combined filters without runtime failure", async () => {
    const rows = [
      {
        id: "log-1",
        activityType: "watering",
        plotName: "สวนบ้าน",
        treeId: null,
        details: null,
        notes: null,
        nextAction: null,
        createdAt: new Date("2026-03-11T10:00:00.000Z"),
      },
    ];

    const { db, recorder } = createMockDb(rows);
    getDbMock.mockReturnValue(db);

    const result = await listRecentActivityLogs({
      plotName: "สวนบ้าน",
      sort: "asc",
      dateStart: "2026-03-10",
      dateEnd: "2026-03-12",
      limit: 5,
    });

    expect(result.status).toBe("ready");
    expect(result.items).toHaveLength(1);
    expect(recorder.whereCalls).toBe(1);
    expect(recorder.limitArg).toBe(5);
    expect(recorder.orderByCalls).toBe(1);
  });
});
