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

  const date =
    mode === "start"
      ? new Date(year, month - 1, day, 0, 0, 0, 0)
      : new Date(year, month - 1, day, 23, 59, 59, 999);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function normalizeRecentActivityLogQuery(
  params: ListRecentActivityLogsParams = {},
): NormalizedListRecentActivityLogsParams {
  const plotName = params.plotName?.trim() || null;
  const sort = params.sort === "asc" ? "asc" : "desc";
  const dateStart = parseYmdDateBoundary(params.dateStart, "start");
  const dateEnd = parseYmdDateBoundary(params.dateEnd, "end");
  const parsedLimit = Number(params.limit);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(Math.trunc(parsedLimit), 1), 100) : 20;

  return {
    plotName,
    sort,
    dateStart,
    dateEnd,
    limit,
  };
}
