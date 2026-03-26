import { describe, expect, it } from "vitest";

import {
  markNextActionDone,
  parsePendingNextActionPayload,
  snoozeNextAction,
} from "@/src/domain/pending-next-action";

describe("pending next action domain - phase 3", () => {
  const samplePending = {
    type: "follow_up",
    trigger_date: "2026-03-04",
    due_date: "2026-03-08",
    message: "ตรวจสภาพใบ",
    status: "pending",
    metadata: {
      warning_days: 1,
      target_days: 4,
    },
  };

  it("parses valid pending payload", () => {
    const parsed = parsePendingNextActionPayload(samplePending);

    expect(parsed).toEqual(samplePending);
  });

  it("marks pending payload as completed", () => {
    const updated = markNextActionDone(samplePending);

    expect(updated).toEqual({
      ...samplePending,
      status: "completed",
    });
  });

  it("snoozes trigger date by one day", () => {
    const updated = snoozeNextAction(samplePending, 1);

    expect(updated).toEqual({
      ...samplePending,
      trigger_date: "2026-03-05",
      status: "pending",
    });
  });
});
