import {
  markPendingNextActionDoneAction,
  snoozePendingNextActionAction,
} from "@/app/actions";
import type { PendingNextActionListItem } from "@/app/actions";
import { parsePendingNextActionPayload } from "@/src/domain/pending-next-action";

type NextActionAlertsProps = {
  pendingActions: PendingNextActionListItem[];
};

export function NextActionAlerts({ pendingActions }: NextActionAlertsProps) {
  return (
    <section className="rounded-card border border-border-subtle bg-surface-raised p-4" aria-label="Next action alerts">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold  uppercase tracking-wider text-text-muted">Next Action Alerts</h2>
        <span className="rounded-full border border-status-warning/30 bg-status-warning/10 px-2 py-0.5 text-xs text-status-warning font-medium">
          {pendingActions.length} pending
        </span>
      </div>

      {pendingActions.length === 0 ? (
        <p className="mt-3 rounded-lg border border-status-success/30 bg-status-success/10 px-3 py-2 text-sm text-status-success">
          วันนี้ไม่มีงานติดตามที่ถึงเวลา 🎉
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {pendingActions.map((log) => {
            const nextAction = parsePendingNextActionPayload(log.nextAction);

            if (!nextAction) {
              return null;
            }

            return (
              <li key={log.id} className="rounded-card border border-border-subtle bg-surface p-3 transition-colors hover:bg-hover">
                <p className="text-sm font-medium text-primary">{nextAction.message}</p>
                <p className="mt-1 text-xs text-text-subtle">
                  แปลง: {log.plotName} • ประเภท: {nextAction.type} • แจ้งเตือน: {nextAction.trigger_date}
                  {nextAction.due_date ? ` • กำหนด: ${nextAction.due_date}` : ""}
                </p>
                <div className="mt-3 flex gap-2">
                  <form action={markPendingNextActionDoneAction}>
                    <input type="hidden" name="logId" value={log.id} />
                    <button type="submit" className="rounded-card bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 transition-opacity">
                      Mark Done
                    </button>
                  </form>

                  <form action={snoozePendingNextActionAction}>
                    <input type="hidden" name="logId" value={log.id} />
                    <input type="hidden" name="days" value="1" />
                    <button type="submit" className="rounded-card border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-muted hover:text-primary transition-colors">
                      Snooze +1 วัน
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
