import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import PlotsPage from "@/app/plots/page";

const listPlotProfilesMock = vi.fn();

vi.mock("@/src/server/plot-profiles", () => ({
  listPlotProfiles: () => listPlotProfilesMock(),
}));

describe("plots page", () => {
  it("shows fallback notice when read model is in fallback mode", async () => {
    listPlotProfilesMock.mockResolvedValueOnce({
      items: [
        {
          slug: "suan_ban",
          nameTh: "สวนบ้าน",
          lat: 12.552967,
          lon: 102.155557,
          stage: "fruit_set",
          soilType: "loamy_sandy",
          waterSource: "clean_mountain",
          sensitivityDrought: 9,
          sensitivityFlood: 3,
          criticalAsset: "showcase",
          notes: "fallback",
          updatedAt: new Date("2026-03-14T15:44:00.000Z"),
        },
      ],
      status: "db_query_failed",
      source: "fallback",
      notice: "อ่านข้อมูล plot_profiles ไม่สำเร็จ",
    });

    render(await PlotsPage());

    expect(screen.getByText(/หมายเหตุข้อมูลแปลง/)).toBeInTheDocument();
    expect(screen.getByText("สวนบ้าน")).toBeInTheDocument();
  });

  it("shows empty state when no profile records are available", async () => {
    listPlotProfilesMock.mockResolvedValueOnce({
      items: [],
      status: "ready",
      source: "database",
      notice: null,
    });

    render(await PlotsPage());

    expect(
      screen.getByText("ยังไม่มีข้อมูลใน plot_profiles กรุณาเติมข้อมูลแปลงเพื่อเปิดใช้งานสถานะแบบการ์ด"),
    ).toBeInTheDocument();
  });
});
