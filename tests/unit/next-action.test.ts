import { describe, expect, it } from "vitest";

import { buildNextActionPayload } from "@/src/domain/next-action";

describe("next action domain", () => {
  it("returns empty object when type is none", () => {
    const payload = buildNextActionPayload({
      type: "none",
      targetDays: 110,
      warningDays: 5,
      customDate: "",
      message: "เตือนเก็บเกี่ยว",
    }, new Date("2026-03-05T00:00:00+07:00"));

    expect(payload).toEqual({});
  });

  it("builds reminder payload from target days and warning days", () => {
    const payload = buildNextActionPayload({
      type: "reminder",
      targetDays: 110,
      warningDays: 5,
      customDate: "",
      message: "ปัดดอกทุเรียน",
    }, new Date("2026-03-05T00:00:00+07:00"));

    expect(payload).toEqual({
      type: "reminder",
      trigger_date: "2026-06-18",
      due_date: "2026-06-23",
      message: "ปัดดอกทุเรียน",
      status: "pending",
      metadata: {
        target_days: 110,
        warning_days: 5,
      },
    });
  });

  it("uses custom due date when provided", () => {
    const payload = buildNextActionPayload({
      type: "follow_up",
      targetDays: 30,
      warningDays: 2,
      customDate: "2026-03-20",
      message: "ตรวจติดตามผล",
    }, new Date("2026-03-05T00:00:00+07:00"));

    expect(payload).toEqual({
      type: "follow_up",
      trigger_date: "2026-03-18",
      due_date: "2026-03-20",
      message: "ตรวจติดตามผล",
      status: "pending",
      metadata: {
        target_days: 30,
        warning_days: 2,
      },
    });
  });
});