import type { ActivityLogListItem } from "@/app/actions";

type LiveLogTableProps = {
  recentLogs: ActivityLogListItem[];
};

export function LiveLogTable({ recentLogs }: LiveLogTableProps) {
  return (
    <section className="rounded-card border border-border-subtle bg-surface-raised p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted mb-3">Live Log Table</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-text-subtle border-b border-border-subtle">
              <th className="pb-2 font-medium">Action</th>
              <th className="pb-2 font-medium">Formula</th>
              <th className="pb-2 font-medium">Plot</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {recentLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-center text-text-subtle">
                  ยังไม่มีข้อมูลล่าสุด
                </td>
              </tr>
            ) : (
              recentLogs.map((log) => {
                const details = (log.details ?? {}) as {
                  formula_name?: string;
                  plot_slug?: string;
                };

                return (
                  <tr key={log.id} className="transition-colors hover:bg-hover">
                    <td className="py-3 uppercase flex items-center gap-2">
                       <span className="inline-block w-2 h-2 rounded-full bg-primary/50"></span>
                       {log.activityType}
                    </td>
                    <td className="py-3 font-medium text-primary">{details.formula_name ?? "-"}</td>
                    <td className="py-3">{log.plotName}</td>
                    <td className="py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-status-success/10 text-status-success border border-status-success/20">
                        active
                      </span>
                    </td>
                    <td className="py-3 numeric text-text-subtle">{log.createdAt?.toLocaleString("th-TH") ?? "-"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
