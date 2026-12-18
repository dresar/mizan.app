"use client";

import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";

interface ThemeToggleButtonProps {
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggleButton({ showLabel = false, className = "" }: ThemeToggleButtonProps) {
  const { theme, setTheme, showToast } = useMizan();

  const handleToggle = () => {
    if (theme === "light") {
      setTheme("dark");
      showToast?.("Mode Gelap aktif", "info");
    } else if (theme === "dark") {
      setTheme("system");
      showToast?.("Mode Bawaan Device aktif", "info");
    } else {
      setTheme("light");
      showToast?.("Mode Terang aktif", "info");
    }
  };

  const label =
    theme === "dark"
      ? "Gelap"
      : theme === "system"
      ? "Sistem"
      : "Terang";

  const title =
    theme === "dark"
      ? "Mode Gelap (Klik untuk Bawaan Device)"
      : theme === "system"
      ? "Mode Bawaan Device (Klik untuk Mode Terang)"
      : "Mode Terang (Klik untuk Mode Gelap)";

  const icon =
    theme === "dark" ? (
      <Moon className="w-4 h-4 text-sky-400" />
    ) : theme === "system" ? (
      <Monitor className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
    ) : (
      <Sun className="w-4 h-4 text-amber-500" />
    );

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={title}
      title={title}
      className={`inline-flex items-center justify-center gap-1.5 p-1.5 sm:p-2 rounded-xl sm:rounded-2xl bg-[#FAF7EE] dark:bg-slate-800 text-[#172033] dark:text-slate-100 hover:bg-[#F3ECE0] dark:hover:bg-slate-700 border border-[#C5A059]/30 dark:border-slate-700 transition-all focus:outline-none cursor-pointer active:scale-95 shrink-0 ${className}`}
    >
      {icon}
      {showLabel && <span className="text-[11px] font-bold">{label}</span>}
    </button>
  );
}
