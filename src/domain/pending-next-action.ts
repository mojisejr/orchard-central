type NextActionStatus = "pending" | "completed" | "dismissed";

export type PendingNextActionPayload = {
  type: "reminder" | "follow_up" | "harvest_forecast";
  trigger_date: string;
  due_date?: string;
  message: string;
  status: NextActionStatus;
  metadata?: Record<string, unknown>;
};

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSupportedType(value: unknown): value is PendingNextActionPayload["type"] {
  return value === "reminder" || value === "follow_up" || value === "harvest_forecast";
}

function isSupportedStatus(value: unknown): value is NextActionStatus {
  return value === "pending" || value === "completed" || value === "dismissed";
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
  const parsed = new Date(year, month - 1, day);

  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    return null;
  }

  return parsed;
}

function formatDateYmd(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function parsePendingNextActionPayload(raw: unknown): PendingNextActionPayload | null {
  if (!isObjectRecord(raw)) {
    return null;
  }

  const type = raw.type;
  const status = raw.status;
  const triggerDate = raw.trigger_date;
  const dueDate = raw.due_date;
  const message = raw.message;

  if (!isSupportedType(type) || !isSupportedStatus(status)) {
    return null;
  }

  if (typeof triggerDate !== "string" || !parseYmdAsLocalDate(triggerDate)) {
    return null;
  }

  if (typeof message !== "string" || message.trim().length === 0) {
    return null;
  }

  if (typeof dueDate !== "undefined" && (typeof dueDate !== "string" || !parseYmdAsLocalDate(dueDate))) {
    return null;
  }

  return {
    type,
    status,
    trigger_date: triggerDate,
    ...(typeof dueDate === "string" ? { due_date: dueDate } : {}),
    message,
    ...(isObjectRecord(raw.metadata) ? { metadata: raw.metadata } : {}),
  };
}

export function markNextActionDone(raw: unknown): PendingNextActionPayload | Record<string, never> {
  const parsed = parsePendingNextActionPayload(raw);

  if (!parsed || parsed.status !== "pending") {
    return {};
  }

  return {
    ...parsed,
    status: "completed",
  };
}

export function snoozeNextAction(raw: unknown, days: number = 1): PendingNextActionPayload | Record<string, never> {
  const parsed = parsePendingNextActionPayload(raw);

  if (!parsed || parsed.status !== "pending") {
    return {};
  }

  const triggerDate = parseYmdAsLocalDate(parsed.trigger_date);

  if (!triggerDate) {
    return {};
  }

  const safeDays = Number.isFinite(days) && days > 0 ? Math.floor(days) : 1;
  const nextTriggerDate = new Date(triggerDate);
  nextTriggerDate.setDate(nextTriggerDate.getDate() + safeDays);

  return {
    ...parsed,
    trigger_date: formatDateYmd(nextTriggerDate),
    status: "pending",
  };
}
