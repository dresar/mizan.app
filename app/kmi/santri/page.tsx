"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Search } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { calculateKmiStatsForSantri, formatKmiScore3 } from "@/lib/kmi-utils";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

export default function KmiSantriPage() {
  const { activeRole, currentUser, santriList, kelasList, kmiAbsensiList, kmiHolidays, kmiMapelList, settings } = useMizan();

  const [unitFilter, setUnitFilter] = useState<"ALL" | "Putra" | "Putri">("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PERINGATAN" | "PEMBINAAN">("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const effectiveUnit =
    activeRole === "KMI" && (currentUser?.gender === "Putra" || currentUser?.gender === "Putri")
      ? currentUser.gender
      : unitFilter;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return santriList
      .filter((s) => {
        if (effectiveUnit !== "ALL" && s.gender !== effectiveUnit) return false;
        if (classFilter !== "ALL" && s.class !== classFilter) return false;
        if (q && !s.name.toLowerCase().includes(q) && !s.nis.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((s) => ({
        santri: s,
        stats: calculateKmiStatsForSantri(s, kmiAbsensiList, kmiHolidays, settings, kmiMapelList),
      }))
      .filter((item) => {
        if (statusFilter === "PERINGATAN") return item.stats.statusInfo.examWarning;
        if (statusFilter === "PEMBINAAN") return item.stats.statusInfo.status !== "Aman";
        return true;
      });
  }, [santriList, effectiveUnit, classFilter, search, kmiAbsensiList, kmiHolidays, kmiMapelList, settings, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [filtered, page]);

  return (
    <RoleShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Data Akademik Santri KMI
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Pantau skor KMI, status pembinaan, hari efektif JP, dan syarat kehadiran ujian.
            </p>
          </div>
          {activeRole === "SUPER_ADMIN" && (
            <div className="flex items-center gap-1.5">
              {(["ALL", "Putra", "Putri"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnitFilter(u);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    unitFilter === u
                      ? "bg-[#1B4D3E] text-white"
                      : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
                  }`}
                >
                  {u === "ALL" ? "Semua" : u}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau NIS..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
          >
            <option value="ALL">Semua Kelas</option>
            {kelasList.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "ALL" | "PERINGATAN" | "PEMBINAAN");
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="PERINGATAN">Peringatan Ujian</option>
            <option value="PEMBINAAN">Pembinaan / SP KMI</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          {paged.map(({ santri, stats }) => (
            <Card key={santri.id} className="p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">{santri.name}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {santri.nis} | Kelas {santri.class}
                    </p>
                  </div>
                  <span className="text-xs font-black text-[#1B4D3E] shrink-0">
                    {formatKmiScore3(stats.kmiScore)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${stats.statusInfo.bg} ${stats.statusInfo.border} ${stats.statusInfo.textClass}`}
                  >
                    {stats.statusInfo.status}
                  </span>
                  {stats.statusInfo.examWarning && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      <AlertTriangle className="w-3 h-3" />
                      Ujian
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1 text-[11px] text-[#475569] dark:text-slate-300 pt-1">
                  <span>Hadir: {stats.hadirJp}/{stats.wajibJp} Sesi</span>
                  <span>Pct: {stats.attendancePct.toFixed(1)}%</span>
                  <span>Terlambat: {stats.terlambatJp}</span>
                  <span>Alpa: {stats.alpaJp}</span>
                  <span className="col-span-2">Mapel kritis: {stats.mapelWarnings.length}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#F1F5F9] dark:border-slate-800 flex justify-end">
                <Link
                  href={`/kmi/santri/detail?id=${encodeURIComponent(santri.id)}`}
                  className="px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-[11px] font-bold"
                >
                  Detail
                </Link>
              </div>
            </Card>
          ))}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-[#E2EBF4] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <span className="text-xs font-bold text-[#64748B]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl border border-[#E2EBF4] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>
    </RoleShell>
  );
}
