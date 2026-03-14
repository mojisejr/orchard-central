import { listPlotProfiles, type PlotProfileItem } from "@/src/server/plot-profiles";

function formatCoordinate(value: number | null) {
  if (value === null) {
    return "-";
  }

  return value.toFixed(6);
}

function resolveRiskBand(profile: PlotProfileItem) {
  const drought = profile.sensitivityDrought ?? 0;
  const flood = profile.sensitivityFlood ?? 0;
  const risk = Math.max(drought, flood);

  if (risk >= 8) {
    return {
      label: "เสี่ยงสูง",
      className: "border-status-danger/30 bg-status-danger/10 text-status-danger",
    };
  }

  if (risk >= 5) {
    return {
      label: "เสี่ยงกลาง",
      className: "border-amber-500/30 bg-amber-500/10 text-amber-200",
    };
  }

  return {
    label: "เสี่ยงต่ำ",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  };
}

function toThaiDateTime(date: Date) {
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function PlotsPage() {
  const result = await listPlotProfiles();

  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-card p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Plots Map</h1>
        <p className="mt-2 text-sm text-text-muted">
          Operational Status Cards: อ่านสภาพแปลงและความเสี่ยงเพื่อใช้ตัดสินใจภาคสนาม
        </p>
        {result.notice && (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            หมายเหตุข้อมูลแปลง: {result.notice}
          </p>
        )}
      </section>

      {result.items.length === 0 ? (
        <section className="mt-4 rounded-card border border-border-subtle bg-surface-raised p-4 text-sm text-text-muted">
          ยังไม่มีข้อมูลใน plot_profiles กรุณาเติมข้อมูลแปลงเพื่อเปิดใช้งานสถานะแบบการ์ด
        </section>
      ) : (
        <section className="mt-4 grid gap-3 md:grid-cols-2">
          {result.items.map((profile) => {
            const riskBand = resolveRiskBand(profile);

            return (
              <article
                key={profile.slug}
                className="rounded-card border border-border-subtle bg-surface-raised p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">{profile.nameTh}</h2>
                    <p className="mt-1 text-xs text-text-subtle">slug: {profile.slug}</p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${riskBand.className}`}
                  >
                    {riskBand.label}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div>
                    <dt className="text-text-subtle">ระยะ</dt>
                    <dd className="text-foreground">{profile.stage ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">ดิน</dt>
                    <dd className="text-foreground">{profile.soilType ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">แหล่งน้ำ</dt>
                    <dd className="text-foreground">{profile.waterSource ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">ทรัพย์สินสำคัญ</dt>
                    <dd className="text-foreground">{profile.criticalAsset ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">Drought</dt>
                    <dd className="text-foreground">{profile.sensitivityDrought ?? "-"}/10</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">Flood</dt>
                    <dd className="text-foreground">{profile.sensitivityFlood ?? "-"}/10</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">ละติจูด</dt>
                    <dd className="font-mono text-foreground">{formatCoordinate(profile.lat)}</dd>
                  </div>
                  <div>
                    <dt className="text-text-subtle">ลองจิจูด</dt>
                    <dd className="font-mono text-foreground">{formatCoordinate(profile.lon)}</dd>
                  </div>
                </dl>

                <div className="mt-3 rounded-lg border border-border-subtle bg-surface p-3 text-sm text-text-muted">
                  {profile.notes?.trim() || "ไม่มีหมายเหตุเพิ่มเติม"}
                </div>

                <p className="mt-3 text-xs text-text-subtle">
                  อัปเดตล่าสุด: {toThaiDateTime(profile.updatedAt)}
                </p>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
