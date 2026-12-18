"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, LayoutGrid, List, Search, Users } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { calculateKmiStatsForSantri, formatKmiScore3 } from "@/lib/kmi-utils";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

type StatusFilter = "ALL" | "AMAN" | "UJIAN" | "PEMBINAAN" | "MAPEL_KRITIS";
type SortMode = "NAME" | "CLASS" | "SCORE_DESC" | "ATTENDANCE_ASC";

export default function KmiSantriPage() {
  const { santriList, kelasList, kmiAbsensiList, kmiHolidays, kmiMapelList, settings } = useMizan();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("NAME");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [page, setPage] = useState(1);

  const enriched = useMemo(
    () =>
      santriList.map((santri) => ({
        santri,
        stats: calculateKmiStatsForSantri(santri, kmiAbsensiList, kmiHolidays, settings, kmiMapelList),
      })),
    [santriList, kmiAbsensiList, kmiHolidays, settings, kmiMapelList]
  );

  const summary = useMemo(() => {
    const withSessions = enriched.filter((e) => e.stats.wajibJp > 0);
    const avgAttendance =
      withSessions.length > 0
        ? withSessions.reduce((sum, e) => sum + e.stats.attendancePct, 0) / withSessions.length
        : 100;
    const examWarnings = enriched.filter((e) => e.stats.statusInfo.examWarning).length;
    const criticalMapel = enriched.reduce((sum, e) => sum + e.stats.mapelWarnings.length, 0);
    return { total: enriched.length, avgAttendance, examWarnings, criticalMapel };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter(({ santri, stats }) => {
      if (classFilter !== "ALL" && santri.class !== classFilter) return false;
      if (q) {
        const blob = `${santri.name} ${santri.nis} ${santri.class} ${santri.gender}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      if (statusFilter === "AMAN") return stats.statusInfo.status === "Aman" && !stats.statusInfo.examWarning;
      if (statusFilter === "UJIAN") return stats.statusInfo.examWarning;
      if (statusFilter === "PEMBINAAN") return stats.statusInfo.status !== "Aman";
      if (statusFilter === "MAPEL_KRITIS") return stats.mapelWarnings.length > 0;
      return true;
    });
    return list.sort((a, b) => {
      if (sortBy === "CLASS") return a.santri.class.localeCompare(b.santri.class) || a.santri.name.localeCompare(b.santri.name);
      if (sortBy === "SCORE_DESC") return b.stats.kmiScore - a.stats.kmiScore;
      if (sortBy === "ATTENDANCE_ASC") return a.stats.attendancePct - b.stats.attendancePct;
      return a.santri.name.localeCompare(b.santri.name);
    });
  }, [enriched, classFilter, search, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  return (
    <RoleShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Data Akademik Santri KMI
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Kulliyyatul Mu&apos;allimin Al-Islamiyyah / Kulliyyatul Mu&apos;allimat Al-Islamiyyah • Semua kelas & unit dalam satu daftar.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#1B4D3E] text-white"
                  : "bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                viewMode === "cards"
                  ? "bg-[#1B4D3E] text-white"
                  : "bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <Card className="p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#64748B] uppercase">Total Santri</span>
              <Users className="w-4 h-4 text-[#1B4D3E]" />
            </div>
            <p className="text-xl font-black text-[#172033] dark:text-slate-100 mt-1">{summary.total}</p>
            <p className="text-[10px] text-[#64748B]">Putra & Putri digabung</p>
          </Card>
          <Card className="p-3.5">
            <span className="text-[10px] font-bold text-[#64748B] uppercase">Rata Kehadiran</span>
            <p className="text-xl font-black text-emerald-700 mt-1">{summary.avgAttendance.toFixed(1)}%</p>
            <p className="text-[10px] text-[#64748B]">Semua sesi KBM KMI</p>
          </Card>
          <Card className="p-3.5">
            <span className="text-[10px] font-bold text-[#64748B] uppercase">Peringatan Ujian</span>
            <p className="text-xl font-black text-rose-600 mt-1">{summary.examWarnings}</p>
            <p className="text-[10px] text-[#64748B]">Kehadiran di bawah batas</p>
          </Card>
          <Card className="p-3.5">
            <span className="text-[10px] font-bold text-[#64748B] uppercase">Mapel Kritis</span>
            <p className="text-xl font-black text-amber-700 mt-1">{summary.criticalMapel}</p>
            <p className="text-[10px] text-[#64748B]">Akumulasi semua santri</p>
          </Card>
        </div>

        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama, NIS, kelas, atau unit..."
                className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 focus:outline-none focus:border-[#1B4D3E]"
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
                setStatusFilter(e.target.value as StatusFilter);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            >
              <option value="ALL">Semua Status</option>
              <option value="AMAN">Aman</option>
              <option value="UJIAN">Peringatan Ujian</option>
              <option value="PEMBINAAN">Pembinaan / SP KMI</option>
              <option value="MAPEL_KRITIS">Ada Mapel Kritis</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            >
              <option value="NAME">Urut Nama</option>
              <option value="CLASS">Urut Kelas</option>
              <option value="SCORE_DESC">Skor KMI Tertinggi</option>
              <option value="ATTENDANCE_ASC">Kehadiran Terendah</option>
            </select>

            <span className="text-[11px] font-bold text-[#64748B] ml-auto">
              {filtered.length} santri ditemukan
            </span>
          </div>
        </Card>

        {filtered.length === 0 ? (
          <Card className="p-8 text-center text-xs text-[#64748B]">
            Tidak ada santri yang cocok dengan filter.
          </Card>
        ) : viewMode === "table" ? (
          <Card className="p-3 sm:p-4 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E2EBF4] dark:border-slate-800 text-left text-[11px] text-[#64748B] uppercase">
                  <th className="py-2 pr-3">No</th>
                  <th className="py-2 px-2">Santri</th>
                  <th className="py-2 px-2">Kelas</th>
                  <th className="py-2 px-2">Unit</th>
                  <th className="py-2 px-2">Skor KMI</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 px-2">Hadir %</th>
                  <th className="py-2 px-2">T</th>
                  <th className="py-2 px-2">A</th>
                  <th className="py-2 px-2">Mapel Kritis</th>
                  <th className="py-2 px-2">Syarat Ujian</th>
                  <th className="py-2 pl-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {paged.map(({ santri, stats }, idx) => (
                  <tr key={santri.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 text-[#94A3B8] font-mono">
                      {(safePage - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="font-bold text-[#172033] dark:text-slate-100">{santri.name}</div>
                      <div className="text-[10px] text-[#64748B] font-mono">{santri.nis}</div>
                    </td>
                    <td className="py-2.5 px-2 font-bold">{santri.class}</td>
                    <td className="py-2.5 px-2 text-[#64748B]">{santri.gender}</td>
                    <td className="py-2.5 px-2 font-black text-[#1B4D3E] dark:text-emerald-300 font-mono">
                      {formatKmiScore3(stats.kmiScore)}
                    </td>
                    <td className="py-2.5 px-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${stats.statusInfo.bg} ${stats.statusInfo.border} ${stats.statusInfo.textClass}`}>
                        {stats.statusInfo.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 font-bold">{stats.attendancePct.toFixed(1)}%</td>
                    <td className="py-2.5 px-2 text-orange-700">{stats.terlambatJp}</td>
                    <td className="py-2.5 px-2 text-rose-700">{stats.alpaJp}</td>
                    <td className="py-2.5 px-2">
                      {stats.mapelWarnings.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {stats.mapelWarnings.length} mapel
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      {stats.statusInfo.examWarning ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Peringatan
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Memenuhi
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <Link
                        href={`/kmi/santri/detail?id=${encodeURIComponent(santri.id)}`}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF7EE] border border-[#C5A059]/30 text-[11px] font-bold text-[#A8833E] whitespace-nowrap"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            {paged.map(({ santri, stats }) => (
              <Card key={santri.id} className="p-3.5 flex flex-col justify-between gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">{santri.name}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {santri.nis} | Kelas {santri.class} | {santri.gender}
                      </p>
                    </div>
                    <span className="text-xs font-black text-[#1B4D3E] dark:text-emerald-300 shrink-0 font-mono">
                      {formatKmiScore3(stats.kmiScore)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${stats.statusInfo.bg} ${stats.statusInfo.border} ${stats.statusInfo.textClass}`}>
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
                    <span>Hadir: {stats.hadirJp}/{stats.wajibJp} sesi</span>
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
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-[#E2EBF4] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <span className="text-xs font-bold text-[#64748B]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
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
