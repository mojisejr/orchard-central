import { formulaSchema, scaleFormulaByVolume } from "@/src/domain/formula";

const formula = formulaSchema.parse({
  id: "f-11",
  name: "สูตร 11 (ไฟท็อป)",
  baseVolumeLiters: 200,
  ingredients: [
    { name: "ฟอสอีทิล", amount: 100, unit: "ml" },
    { name: "แมนโคเซบ", amount: 80, unit: "g" },
  ],
});

const previewScaledIngredients = scaleFormulaByVolume(formula, 400);

const recentLogs = [
  {
    id: "log-01",
    action: "spray",
    formulaName: "สูตร 11 (ไฟท็อป)",
    status: "active",
    plot: "สวนบ้าน",
    createdAt: "03-03-2026 06:45",
  },
  {
    id: "log-02",
    action: "fertilize",
    formulaName: "สูตรบำรุงใบ",
    status: "active",
    plot: "สวนมะขาม",
    createdAt: "02-03-2026 17:30",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-[var(--radius-card)] p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Phase 1: Digital Notebook</h1>
        <p className="mt-2 text-sm text-text-muted">
          Smart Form + Formula Registry + Live Log Table พร้อมต่อ backend เดียวกับ Oracle Ranger
        </p>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3" aria-label="Status signals">
        <div className="rounded-[var(--radius-lg)] border bg-surface p-3">
          <p className="text-xs text-text-subtle">Spray Window</p>
          <p className="mt-1 text-status-success">🟢 Go</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border bg-surface p-3">
          <p className="text-xs text-text-subtle">Rain Alert</p>
          <p className="mt-1 text-status-warning">🟠 Caution</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border bg-surface p-3">
          <p className="text-xs text-text-subtle">Void Status</p>
          <p className="mt-1 text-status-danger">🔴 Stop</p>
        </div>
        <div className="rounded-[var(--radius-lg)] border bg-surface p-3">
          <p className="text-xs text-text-subtle">Irrigation</p>
          <p className="mt-1 text-status-info">🔵 Water</p>
        </div>
      </section>

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4">
        <p className="text-sm font-medium">Formula Registry (Base 200L)</p>
        <p className="mt-1 text-sm text-text-muted">ตัวอย่างสูตร: {formula.name}</p>
        <ul className="mt-3 space-y-2 text-sm">
          {previewScaledIngredients.map((ingredient) => (
            <li key={ingredient.name} className="flex items-center justify-between rounded-lg border p-2">
              <span>{ingredient.name}</span>
              <span className="numeric text-text-subtle">
                {ingredient.amount} {ingredient.unit} / 400L
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4">
        <p className="text-sm font-medium">Smart Activity Logger (MVP)</p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input className="rounded-lg border bg-surface px-3 py-2 text-sm" defaultValue="spray" aria-label="action" />
          <input className="rounded-lg border bg-surface px-3 py-2 text-sm" defaultValue="สวนบ้าน" aria-label="plot" />
          <input className="rounded-lg border bg-surface px-3 py-2 text-sm" defaultValue="สูตร 11 (ไฟท็อป)" aria-label="formula" />
          <input className="rounded-lg border bg-surface px-3 py-2 text-sm" defaultValue="400" aria-label="volume" />
        </div>
        <button
          type="button"
          className="mt-3 w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          บันทึกกิจกรรม
        </button>
      </section>

      <section className="mt-4 rounded-[var(--radius-card)] border bg-surface-raised p-4">
        <p className="text-sm font-medium">Live Log Table</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-text-subtle">
                <th className="pb-2">Action</th>
                <th className="pb-2">Formula</th>
                <th className="pb-2">Plot</th>
                <th className="pb-2">Status</th>
                <th className="pb-2">Created</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.map((log) => (
                <tr key={log.id} className="border-t">
                  <td className="py-2 uppercase">{log.action}</td>
                  <td className="py-2">{log.formulaName}</td>
                  <td className="py-2">{log.plot}</td>
                  <td className="py-2">{log.status}</td>
                  <td className="py-2 numeric">{log.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <nav
        aria-label="Bottom navigation"
        className="frosted-surface fixed inset-x-0 bottom-0 mx-auto flex h-[var(--space-nav-height)] w-full max-w-md items-center justify-around px-2"
      >
        <button type="button" className="rounded-lg px-3 text-sm text-foreground">
          Home
        </button>
        <button type="button" className="rounded-lg px-3 text-sm text-text-muted">
          Logger
        </button>
        <button type="button" className="rounded-lg px-3 text-sm text-text-muted">
          Weather
        </button>
        <button type="button" className="rounded-lg px-3 text-sm text-text-muted">
          Diary
        </button>
      </nav>
    </main>
  );
}
