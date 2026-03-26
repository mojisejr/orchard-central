export type ListRecentActivityLogsParams = {
  plotName?: string;
  sort?: "asc" | "desc";
  dateStart?: string;
  dateEnd?: string;
  limit?: number;
};

type NormalizedListRecentActivityLogsParams = {
  plotName: string | null;
  sort: "asc" | "desc";
  dateStart: Date | null;
  dateEnd: Date | null;
  limit: number;
};

const YMD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const BANGKOK_UTC_OFFSET_HOURS = 7;

function isValidYmdDate(year: number, month: number, day: number) {
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    !Number.isNaN(utcDate.getTime()) &&
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

function parseValidYmd(raw: string | undefined) {
  const value = raw?.trim();

  if (!value || !YMD_PATTERN.test(value)) {
    return null;
  }

  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }

  if (!isValidYmdDate(year, month, day)) {
    return null;
  }

  return {
    value,
    key: year * 10000 + month * 100 + day,
  };
}

function parseYmdDateBoundary(raw: string | undefined, mode: "start" | "end") {
  const value = raw?.trim();

  if (!value || !YMD_PATTERN.test(value)) {
    return null;
  }

  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }

  if (!isValidYmdDate(year, month, day)) {
    return null;
  }

  // Normalize date-only input to deterministic Asia/Bangkok day boundaries in UTC.
  const utcDate =
    mode === "start"
      ? new Date(Date.UTC(year, month - 1, day, -BANGKOK_UTC_OFFSET_HOURS, 0, 0, 0))
      : new Date(Date.UTC(year, month - 1, day, 23 - BANGKOK_UTC_OFFSET_HOURS, 59, 59, 999));

  if (Number.isNaN(utcDate.getTime())) {
    return null;
  }

  return utcDate;
}

export function normalizeRecentActivityLogQuery(
  params: ListRecentActivityLogsParams = {},
): NormalizedListRecentActivityLogsParams {
  const plotName = params.plotName?.trim() || null;
  const sort = params.sort === "asc" ? "asc" : "desc";
  const parsedDateStart = parseValidYmd(params.dateStart);
  const parsedDateEnd = parseValidYmd(params.dateEnd);
  let dateStartInput = parsedDateStart?.value;
  let dateEndInput = parsedDateEnd?.value;
  const parsedLimit = Number(params.limit);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(Math.trunc(parsedLimit), 1), 100) : 20;

  // Keep partial filters optional; if range is inverted, normalize input dates to chronological order first.
  if (parsedDateStart && parsedDateEnd && parsedDateStart.key > parsedDateEnd.key) {
    [dateStartInput, dateEndInput] = [dateEndInput, dateStartInput];
  }

  const dateStart = parseYmdDateBoundary(dateStartInput, "start");
  const dateEnd = parseYmdDateBoundary(dateEndInput, "end");

  return {
    plotName,
    sort,
    dateStart,
    dateEnd,
    limit,
  };
}
