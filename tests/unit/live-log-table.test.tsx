import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  LiveLogTable,
  formatRelativeTime,
  resolveLogSignal,
  resolveNextActionNotice,
  toActionLabel,
} from "@/src/components/dashboard/LiveLogTable";

describe("live log feed formatting", () => {
  it("maps known activity types to Thai action labels", () => {
    expect(toActionLabel("watering")).toBe("รดน้ำ");
    expect(toActionLabel("spraying")).toBe("พ่นสาร");
    expect(toActionLabel("other")).toBe("other");
  });

  it("formats relative time deterministically", () => {
    const now = new Date("2026-03-14T12:00:00.000Z");

    expect(formatRelativeTime(new Date("2026-03-14T11:59:40.000Z"), now)).toBe("เมื่อสักครู่");
    expect(formatRelativeTime(new Date("2026-03-14T11:30:00.000Z"), now)).toBe("30 นาทีที่แล้ว");
    expect(formatRelativeTime(new Date("2026-03-14T09:00:00.000Z"), now)).toBe("3 ชั่วโมงที่แล้ว");
    expect(formatRelativeTime(new Date("2026-03-12T12:00:00.000Z"), now)).toBe("2 วันที่แล้ว");
  });

  it("returns status signal from recency windows", () => {
    const now = new Date("2026-03-14T12:00:00.000Z");

    expect(resolveLogSignal(new Date("2026-03-14T08:30:00.000Z"), now).label).toBe("กำลังเคลื่อนไหว");
    expect(resolveLogSignal(new Date("2026-03-13T12:00:00.000Z"), now).label).toBe("มีอัปเดตล่าสุด");
    expect(resolveLogSignal(new Date("2026-03-10T12:00:00.000Z"), now).label).toBe("ยังเงียบ");
  });

  it("shows explicit empty state for plots without logs", () => {
    render(<LiveLogTable recentLogs={[]} plotName="สวนบ้าน" title="Live Feed" />);

    expect(screen.getByText("ยังไม่มีกิจกรรมล่าสุดของสวนนี้")).toBeInTheDocument();
  });

  it("resolves concise next-action notice", () => {
    expect(resolveNextActionNotice({ status: "pending" }).label).toBe("มี Next Action");
    expect(resolveNextActionNotice({ status: "completed" }).label).toBe("ไม่มี Next Action");
    expect(resolveNextActionNotice(null).label).toBe("ไม่มี Next Action");
  });

  it("shows plot name badge and next action state in each log item", () => {
    render(
      <LiveLogTable
        title="Live Feed"
        plotName="สวนบ้าน"
        recentLogs={[
          {
            id: "log-1",
            activityType: "watering",
            plotName: "สวนบ้าน",
            treeId: null,
            details: { formula_name: "สูตรเช้า" },
            notes: null,
            nextAction: { status: "pending" },
            createdAt: new Date("2026-03-14T10:00:00.000Z"),
          },
        ]}
      />,
    );

    expect(screen.getByText("สวนบ้าน")).toBeInTheDocument();
    expect(screen.getByText("มี Next Action")).toBeInTheDocument();
  });
});
