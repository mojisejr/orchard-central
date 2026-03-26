"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusCircle, Home, List, Beaker, Menu, Settings, LogOut, Sprout, Leaf } from "lucide-react";
import { useState } from "react";

import { logoutAction } from "@/app/auth-actions";

export function Sidebar() {
  const pathname = usePathname();
  const [isExpanded, setIsExpanded] = useState(true);

  const isActive = (path: string) => {
    return pathname === path ? "bg-hover text-primary" : "text-text-subtle hover:bg-hover hover:text-primary";
  };

  return (
    <aside
      className={`hidden md:flex md:h-dvh md:flex-col border-r border-border-subtle bg-surface transition-all duration-300 ${isExpanded ? "w-64" : "w-20"}`}
    >
      <div className="flex h-16 items-center justify-between px-4 border-b border-border-subtle">
        <Link href="/" className={`flex items-center gap-2 font-bold text-lg tracking-tight hover:opacity-80 overflow-hidden ${!isExpanded && "hidden"}`}>
          <Sprout className="h-6 w-6 text-primary shrink-0" />
          <span className="whitespace-nowrap">Orchard Central</span>
        </Link>
        {!isExpanded && (
          <Link href="/" className="mx-auto">
            <Sprout className="h-6 w-6 text-primary shrink-0" />
          </Link>
        )}
        <button 
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-text-subtle hover:text-primary p-2 rounded-card hidden lg:block"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>
      
      <div className="flex-1 py-6 px-3 space-y-6 overflow-y-auto overflow-x-hidden">
        
        {/* Operations */}
        <div className="space-y-1">
          {isExpanded && <div className="px-3 mb-2 text-xs font-semibold text-text-muted uppercase tracking-wider">Operations</div>}
          <Link href="/" className={`flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium transition-colors ${isActive("/")}`} title="Dashboard">
            <Home className="h-5 w-5 shrink-0" />
            {isExpanded && <span>Dashboard</span>}
          </Link>
          <Link href="/logs" className={`flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium transition-colors ${isActive("/logs")}`} title="Activity Logs">
            <List className="h-5 w-5 shrink-0" />
            {isExpanded && <span>Activity Logs</span>}
          </Link>
        </div>

        {/* Research */}
        <div className="space-y-1">
          {isExpanded && <div className="px-3 mb-2 text-xs font-semibold text-text-muted uppercase tracking-wider">Research</div>}
          <Link href="/formulas" className={`flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium transition-colors ${isActive("/formulas")}`} title="Formula Engine">
            <Beaker className="h-5 w-5 shrink-0" />
            {isExpanded && <span>Formula Engine</span>}
          </Link>
          <Link href="/plots" className={`flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium transition-colors ${isActive("/plots")}`} title="Plots Map">
            <Leaf className="h-5 w-5 shrink-0" />
            {isExpanded && <span>Plots Map</span>}
          </Link>
        </div>

        {/* Action */}
        <div className="pt-4">
          <Link href="/add" className={`flex items-center justify-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-primary-foreground bg-primary hover:opacity-90 transition-opacity shadow-lg shadow-primary/10 ${!isExpanded && "!p-2"}`} title="New Entry">
            <PlusCircle className="h-5 w-5 shrink-0" />
            {isExpanded && <span className="whitespace-nowrap">New Entry</span>}
          </Link>
        </div>

      </div>
      
      {/* System */}
      <div className="p-3 border-t border-border-subtle">
        {isExpanded && <div className="px-3 mb-2 text-xs font-semibold text-text-muted uppercase tracking-wider">System</div>}
        <div className="space-y-1">
          <button className="w-full flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-text-subtle hover:bg-hover hover:text-primary transition-colors" title="Settings">
            <Settings className="h-5 w-5 shrink-0" />
            {isExpanded && <span>Settings</span>}
          </button>
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full flex items-center gap-3 rounded-card px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10 transition-colors"
              title="Logout"
            >
              <LogOut className="h-5 w-5 shrink-0" />
              {isExpanded && <span>Logout</span>}
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
