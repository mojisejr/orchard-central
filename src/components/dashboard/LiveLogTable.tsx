import type { ActivityLogListItem } from "@/app/actions";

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

export function LiveLogTable({ recentLogs, plotName, title = "Live Log" }: LiveLogTableProps) {
  return (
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
              <li key={log.id} className="rounded-xl border border-border-subtle bg-surface px-3 py-2">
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
                    <p className="mt-1 text-xs text-text-subtle">{formatRelativeTime(log.createdAt)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
