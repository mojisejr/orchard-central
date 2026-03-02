export default function Home() {
  return (
    <main className="relative min-h-screen bg-background px-4 pb-6 pt-4 text-foreground">
      <section className="frosted-surface rounded-[var(--radius-card)] p-4">
        <p className="text-sm text-text-subtle">Orchard Central</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Theme Baseline</h1>
        <p className="mt-2 text-sm text-text-muted">
          Mobile-first, high-contrast tokens พร้อมใช้สำหรับทุก phase ถัดไป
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
        <p className="text-sm text-text-subtle">Latest Operation</p>
        <p className="numeric mt-2 text-xl font-semibold">03:45 วันก่อนพ่นยา</p>
        <button
          type="button"
          className="mt-3 w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          เพิ่มบันทึกกิจกรรม
        </button>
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
