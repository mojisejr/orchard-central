import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  LiveLogTable,
  formatAbsoluteDateTime,
  formatElapsedDaysForLog,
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

  it("formats absolute date-time and elapsed-day metadata", () => {
    const createdAt = new Date("2026-03-14T10:00:00+07:00");
    const now = new Date("2026-03-16T10:00:00+07:00");

    expect(formatAbsoluteDateTime(createdAt)).toMatch(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} น\./);
    expect(formatElapsedDaysForLog(createdAt, now)).toBe("2 วันที่แล้ว");
    expect(formatAbsoluteDateTime(null)).toBe("-");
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
    expect(screen.getByText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} น\./)).toBeInTheDocument();
    expect(screen.getByText(/วันที่แล้ว|วันนี้/)).toBeInTheDocument();
  });

  it("opens detail modal from log item and supports Esc close", () => {
    render(
      <LiveLogTable
        title="Live Feed"
        plotName="สวนบ้าน"
        recentLogs={[
          {
            id: "log-modal-1",
            activityType: "watering",
            plotName: "สวนบ้าน",
            treeId: null,
            details: { formula_name: "สูตรค่ำ", amount_l: 120 },
            notes: "ตรวจหัวน้ำหยด",
            nextAction: { status: "pending", message: "เช็กซ้ำพรุ่งนี้" },
            createdAt: new Date("2026-03-14T10:00:00.000Z"),
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "เปิดรายละเอียดกิจกรรม รดน้ำ" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText("รายละเอียดกิจกรรม")).toBeInTheDocument();
    expect(within(dialog).getByText("ตรวจหัวน้ำหยด")).toBeInTheDocument();
    expect(within(dialog).getByText(/สูตรค่ำ/)).toBeInTheDocument();
    expect(within(dialog).getByText(/เช็กซ้ำพรุ่งนี้/)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows fallback copies in modal when note and next action are missing", () => {
    render(
      <LiveLogTable
        title="Live Feed"
        plotName="สวนล่าง"
        recentLogs={[
          {
            id: "log-modal-2",
            activityType: "monitoring",
            plotName: "สวนล่าง",
            treeId: null,
            details: null,
            notes: null,
            nextAction: null,
            createdAt: new Date("2026-03-14T09:00:00.000Z"),
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "เปิดรายละเอียดกิจกรรม ตรวจแปลง" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("ไม่มี Metadata สำหรับรายการนี้")).toBeInTheDocument();
    expect(within(dialog).getByText("ไม่มีหมายเหตุเพิ่มเติม")).toBeInTheDocument();
    expect(within(dialog).getByText("ไม่มี Next Action สำหรับรายการนี้")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("presentation"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "เปิดรายละเอียดกิจกรรม ตรวจแปลง" }));
    fireEvent.click(screen.getByText("ปิด"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
