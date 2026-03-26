import Link from "next/link";
import { PlusCircle, Home, List, Beaker, Menu } from "lucide-react";

export function BottomNav() {
  return (
    <nav className="frosted-surface fixed inset-x-0 bottom-0 z-50 flex h-[var(--size-nav-height)] w-full items-center justify-around px-2 md:hidden border-t border-border-subtle safe-bottom">
      <Link href="/" className="flex flex-col items-center justify-center text-text-subtle hover:text-primary min-h-[var(--size-touch-target)] w-16">
        <Home className="mb-1 h-5 w-5" />
        <span className="text-[10px] font-medium">Home</span>
      </Link>
      <Link href="/logs" className="flex flex-col items-center justify-center text-text-subtle hover:text-primary min-h-[var(--size-touch-target)] w-16">
        <List className="mb-1 h-5 w-5" />
        <span className="text-[10px] font-medium">Logs</span>
      </Link>

      <Link href="/add" className="group -mt-6 flex flex-col items-center justify-center min-h-[var(--size-touch-target)]">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20 ring-4 ring-bg-app transition-transform group-hover:scale-105 active:scale-95">
          <PlusCircle className="h-7 w-7" />
        </div>
      </Link>

      <Link href="/formulas" className="flex flex-col items-center justify-center text-text-subtle hover:text-primary min-h-[var(--size-touch-target)] w-16">
        <Beaker className="mb-1 h-5 w-5" />
        <span className="text-[10px] font-medium">Formulas</span>
      </Link>
      <button className="flex flex-col items-center justify-center text-text-subtle hover:text-primary min-h-[var(--size-touch-target)] w-16">
        <Menu className="mb-1 h-5 w-5" />
        <span className="text-[10px] font-medium">More</span>
      </button>
    </nav>
  );
}
