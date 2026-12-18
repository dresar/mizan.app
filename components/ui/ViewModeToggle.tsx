"use client";

import React from "react";
import { LayoutGrid, List } from "lucide-react";

export type ViewMode = "grid" | "list";

export interface ViewModeToggleProps {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  className?: string;
}

export function ViewModeToggle({
  mode,
  onChange,
  className = ""
}: ViewModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Tampilan mode"
      className={`inline-flex items-center rounded-lg bg-[#EEF2F6] dark:bg-slate-800 p-0.5 border border-[#E2E8F0]/60 dark:border-slate-700 ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange("grid")}
        aria-label="Tampilan kisi"
        aria-pressed={mode === "grid"}
        className={`inline-flex items-center justify-center p-1.5 rounded-[6px] text-xs transition-all ${
          mode === "grid"
            ? "bg-white dark:bg-slate-900 text-[#1B4D3E] dark:text-emerald-400 shadow-2xs font-bold"
            : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100"
        }`}
      >
        <LayoutGrid className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={() => onChange("list")}
        aria-label="Tampilan daftar"
        aria-pressed={mode === "list"}
        className={`inline-flex items-center justify-center p-1.5 rounded-[6px] text-xs transition-all ${
          mode === "list"
            ? "bg-white dark:bg-slate-900 text-[#1B4D3E] dark:text-emerald-400 shadow-2xs font-bold"
            : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100"
        }`}
      >
        <List className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
