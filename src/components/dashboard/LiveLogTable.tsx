"use client";

import { useEffect, useMemo, useState } from "react";

import type { ActivityLogListItem } from "@/app/actions";
import { formatDateDmy, formatElapsedDays, getElapsedDays } from "@/src/domain/dashboard-brief";

type LiveLogTableProps = {
  recentLogs: ActivityLogListItem[];
  plotName?: string;
  title?: string;
};

type LogSignal = {
  label: string;
  toneClassName: string;
  dotClassName: string;
};

type NextActionNotice = {
  label: string;
  toneClassName: string;
};

export function toActionLabel(activityType: string) {
  if (activityType === "watering") {
    return "รดน้ำ";
  }

  if (activityType === "spraying") {
    return "พ่นสาร";
  }

  if (activityType === "fertilizing") {
    return "ใส่ปุ๋ย";
  }

  if (activityType === "monitoring") {
    return "ตรวจแปลง";
  }

  if (activityType === "pruning") {
    return "ตัดแต่ง";
  }

  return activityType;
}

export function formatRelativeTime(createdAt: Date | null | undefined, now = new Date()) {
  if (!createdAt) {
    return "-";
  }

  const diffMs = now.getTime() - createdAt.getTime();
  const safeDiffMs = Number.isFinite(diffMs) ? Math.max(0, diffMs) : 0;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (safeDiffMs < minute) {
    return "เมื่อสักครู่";
  }

  if (safeDiffMs < hour) {
    return `${Math.floor(safeDiffMs / minute)} นาทีที่แล้ว`;
  }

  if (safeDiffMs < day) {
    return `${Math.floor(safeDiffMs / hour)} ชั่วโมงที่แล้ว`;
  }

  if (safeDiffMs < 7 * day) {
    return `${Math.floor(safeDiffMs / day)} วันที่แล้ว`;
  }

  return createdAt.toLocaleString("th-TH");
}

export function resolveLogSignal(createdAt: Date | null | undefined, now = new Date()): LogSignal {
  if (!createdAt) {
    return {
      label: "ไม่มีเวลาอ้างอิง",
      toneClassName: "bg-surface text-text-subtle border-border-subtle",
      dotClassName: "bg-text-subtle/40",
    };
  }

  const diffHours = Math.max(0, now.getTime() - createdAt.getTime()) / (60 * 60 * 1000);

  if (diffHours <= 6) {
    return {
      label: "กำลังเคลื่อนไหว",
      toneClassName: "bg-status-success/10 text-status-success border-status-success/30",
      dotClassName: "bg-status-success",
    };
  }

  if (diffHours <= 48) {
    return {
      label: "มีอัปเดตล่าสุด",
      toneClassName: "bg-amber-500/10 text-amber-200 border-amber-500/30",
      dotClassName: "bg-amber-300",
    };
  }

  return {
    label: "ยังเงียบ",
    toneClassName: "bg-surface text-text-subtle border-border-subtle",
    dotClassName: "bg-text-subtle/50",
  };
}

export function formatAbsoluteDateTime(createdAt: Date | null | undefined) {
  if (!createdAt) {
    return "-";
  }

  const hours = String(createdAt.getHours()).padStart(2, "0");
  const minutes = String(createdAt.getMinutes()).padStart(2, "0");

  return `${formatDateDmy(createdAt)} ${hours}:${minutes} น.`;
}

export function formatElapsedDaysForLog(createdAt: Date | null | undefined, now = new Date()) {
  return formatElapsedDays(getElapsedDays(createdAt ?? null, now));
}

function isPendingNextAction(value: unknown): value is { status: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    typeof (value as { status?: unknown }).status === "string"
  );
}

export function resolveNextActionNotice(nextAction: unknown): NextActionNotice {
  if (isPendingNextAction(nextAction) && nextAction.status === "pending") {
    return {
      label: "มี Next Action",
      toneClassName: "border-status-success/30 bg-status-success/10 text-status-success",
    };
  }

  return {
    label: "ไม่มี Next Action",
    toneClassName: "border-border-subtle bg-surface text-text-subtle",
  };
}

function formatJson(value: unknown) {
  if (value === null || typeof value === "undefined") {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function LiveLogTable({ recentLogs, plotName, title = "Live Log" }: LiveLogTableProps) {
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const selectedLog = useMemo(() => recentLogs.find((item) => item.id === selectedLogId) ?? null, [recentLogs, selectedLogId]);

  useEffect(() => {
    if (!selectedLog) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedLogId(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedLog]);

  const metadataContent = formatJson(selectedLog?.details);
  const nextActionContent = formatJson((selectedLog as { nextAction?: unknown } | null)?.nextAction);

  return (
    <>
      <section className="rounded-card border border-border-subtle bg-surface-raised p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-text-muted">{title}</h3>
          <p className="text-xs text-text-subtle">ใหม่ → เก่า</p>
        </div>

        {recentLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-subtle bg-surface px-3 py-4 text-sm text-text-subtle">
            ยังไม่มีกิจกรรมล่าสุดของสวนนี้
          </div>
        ) : (
          <ul className="space-y-2">
            {recentLogs.map((log) => {
              const details = (log.details ?? {}) as {
                formula_name?: string;
              };
              const signal = resolveLogSignal(log.createdAt);
              const nextActionNotice = resolveNextActionNotice((log as { nextAction?: unknown }).nextAction);
              const plotNameLabel = plotName ?? log.plotName;

              return (
                <li key={log.id} className="rounded-xl border border-border-subtle bg-surface px-3 py-2 transition-colors hover:bg-hover/50">
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setSelectedLogId(log.id)}
                    aria-label={`เปิดรายละเอียดกิจกรรม ${toActionLabel(log.activityType)}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                          <span className={`inline-block h-2 w-2 rounded-full ${signal.dotClassName}`} aria-hidden="true" />
                          {toActionLabel(log.activityType)}
                        </p>
                        <p className="mt-1">
                          <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface-raised px-2 py-0.5 text-[10px] font-medium text-text-muted">
                            {plotNameLabel}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-text-subtle">
                          สูตร: <span className="text-text-muted">{details.formula_name ?? "-"}</span>
                        </p>
                        <p className="mt-1">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${nextActionNotice.toneClassName}`}
                          >
                            {nextActionNotice.label}
                          </span>
                        </p>
                        {log.notes ? <p className="mt-1 text-xs text-text-subtle">หมายเหตุ: {log.notes}</p> : null}
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${signal.toneClassName}`}
                        >
                          {signal.label}
                        </span>
                        <p className="mt-1 text-xs text-text-subtle">{formatAbsoluteDateTime(log.createdAt)}</p>
                        <p className="text-xs text-text-subtle">{formatElapsedDaysForLog(log.createdAt)}</p>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selectedLog ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 md:items-center"
          onClick={() => setSelectedLogId(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-log-detail-title"
            className="w-full max-w-2xl rounded-card border border-border-subtle bg-surface-raised p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 id="live-log-detail-title" className="text-base font-semibold text-foreground">
                รายละเอียดกิจกรรม
              </h4>
              <button
                type="button"
                onClick={() => setSelectedLogId(null)}
                className="rounded-full border border-border-subtle px-2 py-1 text-xs text-text-subtle hover:bg-hover"
              >
                ปิด
              </button>
            </div>

            <div className="space-y-4 md:max-h-[70vh] md:overflow-y-auto md:pr-1">
              <section>
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Metadata</p>
                {metadataContent ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-text-subtle">
                    {metadataContent}
                  </pre>
                ) : (
                  <p className="mt-2 text-sm text-text-subtle">ไม่มี Metadata สำหรับรายการนี้</p>
                )}
              </section>

              <section>
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Note</p>
                {selectedLog.notes ? (
                  <p className="mt-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-subtle">
                    {selectedLog.notes}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-text-subtle">ไม่มีหมายเหตุเพิ่มเติม</p>
                )}
              </section>

              <section>
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Next Action</p>
                {nextActionContent ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-text-subtle">
                    {nextActionContent}
                  </pre>
                ) : (
                  <p className="mt-2 text-sm text-text-subtle">ไม่มี Next Action สำหรับรายการนี้</p>
                )}
              </section>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
