import type { ListRecentActivityLogsParams } from "@/src/domain/activity-log-query";

export type LogsPageSearchParams = Record<string, string | string[] | undefined>;

export type LogsPageFilters = {
  plotName: string;
  sort: "asc" | "desc";
  dateStart: string;
  dateEnd: string;
};

export function firstQueryValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

export function normalizeLogsPageFilters(params: LogsPageSearchParams): LogsPageFilters {
  const plotName = firstQueryValue(params.plotName).trim();
  const sortRaw = firstQueryValue(params.sort).trim();
  const dateStart = firstQueryValue(params.dateStart).trim();
  const dateEnd = firstQueryValue(params.dateEnd).trim();

  return {
    plotName,
    sort: sortRaw === "asc" ? "asc" : "desc",
    dateStart,
    dateEnd,
  };
}

export function toLogQueryParams(filters: LogsPageFilters) {
  const params = new URLSearchParams();

  if (filters.plotName) {
    params.set("plotName", filters.plotName);
  }

  if (filters.sort !== "desc") {
    params.set("sort", filters.sort);
  }

  if (filters.dateStart) {
    params.set("dateStart", filters.dateStart);
  }

  if (filters.dateEnd) {
    params.set("dateEnd", filters.dateEnd);
  }

  return params;
}

export function hasActiveLogFilters(filters: LogsPageFilters) {
  return Boolean(filters.plotName || filters.dateStart || filters.dateEnd || filters.sort !== "desc");
}

export function buildActiveFilterSummary(filters: LogsPageFilters) {
  const summary: string[] = [];

  if (filters.plotName) {
    summary.push(`สวน: ${filters.plotName}`);
  }

  summary.push(filters.sort === "asc" ? "เรียง: เก่า -> ใหม่" : "เรียง: ใหม่ -> เก่า");

  if (filters.dateStart) {
    summary.push(`เริ่ม: ${filters.dateStart}`);
  }

  if (filters.dateEnd) {
    summary.push(`ถึง: ${filters.dateEnd}`);
  }

  return summary;
}

export function toRecentActivityLogParams(filters: LogsPageFilters): ListRecentActivityLogsParams {
  return {
    plotName: filters.plotName || undefined,
    sort: filters.sort,
    dateStart: filters.dateStart || undefined,
    dateEnd: filters.dateEnd || undefined,
  };
}
