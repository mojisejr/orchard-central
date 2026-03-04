export type NextActionType = "none" | "reminder" | "follow_up" | "harvest_forecast";

export type NextActionPayload = {
  type: Exclude<NextActionType, "none">;
  trigger_date: string;
  due_date?: string;
  message: string;
  status: "pending" | "completed" | "dismissed";
  metadata: {
    target_days?: number;
    warning_days: number;
  };
};

type BuildNextActionInput = {
  type: string;
  targetDays: number | null;
  warningDays: number | null;
  customDate: string;
  message: string;
};

function formatDateYmd(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);

  return next;
}

function parseYmdAsLocalDate(raw: string) {
  const matched = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!matched) {
    return null;
  }

  const [, yearRaw, monthRaw, dayRaw] = matched;
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }

  const parsed = new Date(year, month - 1, day);

  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    return null;
  }

  return parsed;
}

export function buildNextActionPayload(input: BuildNextActionInput, now: Date = new Date()): NextActionPayload | Record<string, never> {
  const normalizedType = input.type.trim();

  if (normalizedType !== "reminder" && normalizedType !== "follow_up" && normalizedType !== "harvest_forecast") {
    return {};
  }

  const safeWarningDays = input.warningDays && input.warningDays > 0 ? input.warningDays : 0;
  const targetDays = input.targetDays && input.targetDays > 0 ? input.targetDays : null;
  const customDate = input.customDate.trim();

  const customDueDate = customDate ? parseYmdAsLocalDate(customDate) : null;
  const dueDate = customDueDate ?? (targetDays ? addDays(now, targetDays) : null);

  if (!dueDate) {
    return {};
  }

  const triggerDate = addDays(dueDate, safeWarningDays * -1);

  return {
    type: normalizedType,
    trigger_date: formatDateYmd(triggerDate),
    due_date: formatDateYmd(dueDate),
    message: input.message.trim() || "มีรายการติดตามผล",
    status: "pending",
    metadata: {
      ...(targetDays ? { target_days: targetDays } : {}),
      warning_days: safeWarningDays,
    },
  };
}