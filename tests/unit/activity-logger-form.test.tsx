import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ActivityLoggerForm } from "@/src/components/activity-logger-form";

describe("activity logger form - phase 2 next action UI", () => {
  it("keeps next action fields disabled by default", () => {
    const { container } = render(
      <ActivityLoggerForm
        action={async () => {}}
        recipes={[]}
        defaultVolume={200}
      />,
    );

    const nextActionTypeHidden = container.querySelector('input[name="nextActionType"][value="none"]');
    expect(nextActionTypeHidden).toBeInTheDocument();
    expect(screen.queryByLabelText("next action type")).not.toBeInTheDocument();
  });

  it("shows semantic fields when next action is enabled", () => {
    render(
      <ActivityLoggerForm
        action={async () => {}}
        recipes={[]}
        defaultVolume={200}
      />,
    );

    fireEvent.click(screen.getByRole("checkbox", { name: /ตั้งเตือน/ }));

    expect(screen.getByLabelText("next action type")).toBeInTheDocument();
    expect(screen.getByLabelText("next action mode")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("อีกกี่วัน (Days to Target)")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("เตือนก่อนกี่วัน (Warning Days)")).toBeInTheDocument();
  });

  it("switches to manual date mode correctly", () => {
    const { container } = render(
      <ActivityLoggerForm
        action={async () => {}}
        recipes={[]}
        defaultVolume={200}
      />,
    );

    fireEvent.click(screen.getByRole("checkbox", { name: /ตั้งเตือน/ }));
    fireEvent.change(screen.getByLabelText("next action mode"), { target: { value: "manual" } });

    expect(screen.getByDisplayValue("ระบุวันที่เอง")).toBeInTheDocument();
    const dateInput = container.querySelector('input[name="customDate"][type="date"]');
    expect(dateInput).toBeInTheDocument();
  });
});
