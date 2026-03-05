import Link from "next/link";
import { PlusCircle, Home, List, Beaker, Settings, LogOut, Sprout } from "lucide-react";

export function Sidebar() {
  return (
    <aside className="hidden md:flex flex-col w-64 border-r border-border-subtle bg-surface min-h-screen sticky top-0 left-0">
      <div className="flex h-16 items-center px-6 border-b border-border-subtle">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg tracking-tight hover:opacity-80">
          <Sprout className="h-6 w-6 text-primary" />
          <span>Orchard Central</span>
        </Link>
      </div>
      
      <div className="flex-1 py-6 px-4 space-y-6 overflow-y-auto">
        <div className="space-y-1">
          <Link href="/" className="flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-text-subtle hover:bg-hover hover:text-primary transition-colors">
            <Home className="h-4 w-4" />
            Dashboard
          </Link>
          <Link href="/logs" className="flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-text-subtle hover:bg-hover hover:text-primary transition-colors">
            <List className="h-4 w-4" />
            Activity Logs
          </Link>
          <Link href="/formulas" className="flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-text-subtle hover:bg-hover hover:text-primary transition-colors">
            <Beaker className="h-4 w-4" />
            Formula Engine
          </Link>
          <Link href="/add" className="flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 transition-colors mt-2">
            <PlusCircle className="h-4 w-4" />
            New Entry
          </Link>
        </div>
      </div>
      
      <div className="p-4 border-t border-border-subtle">
        <div className="space-y-1">
          <button className="w-full flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-text-subtle hover:bg-hover hover:text-primary transition-colors">
            <Settings className="h-4 w-4" />
            Settings
          </button>
          <button className="w-full flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10 transition-colors">
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </div>
    </aside>
  );
}
