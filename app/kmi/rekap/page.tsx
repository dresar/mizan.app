"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, Search } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { calculateKmiStatsForSantri, formatKmiScore3 } from "@/lib/kmi-utils";
import { exportKmiRekapExcel, exportKmiRekapPdf } from "@/lib/kmi-export";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

export default function KmiRekapPage() {
  const {
    activeRole,
    currentUser,
    santriList,
    kelasList,
    kmiAbsensiList,
    kmiPenilaianList,
    kmiHolidays,
    kmiMapelList,
    kmiJurnalList,
    settings,
  } = useMizan();

  const [unitFilter, setUnitFilter] = useState<"ALL" | "Putra" | "Putri">("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const effectiveUnit =
    activeRole === "KMI" && (currentUser?.gender === "Putra" || currentUser?.gender === "Putri")
      ? currentUser.gender
      : unitFilter;

  const scopedSantri = useMemo(() => {
    const q = search.trim().toLowerCase();
    return santriList.filter((s) => {
      if (effectiveUnit !== "ALL" && s.gender !== effectiveUnit) return false;
      if (classFilter !== "ALL" && s.class !== classFilter) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.nis.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [santriList, effectiveUnit, classFilter, search]);

  const scopedAbsensi = useMemo(() => {
    const ids = new Set(scopedSantri.map((s) => s.id));
    return kmiAbsensiList.filter((a) => ids.has(a.santriId));
  }, [kmiAbsensiList, scopedSantri]);

  const scopedPenilaian = useMemo(() => {
    const ids = new Set(scopedSantri.map((s) => s.id));
    return kmiPenilaianList.filter((p) => ids.has(p.santriId));
  }, [kmiPenilaianList, scopedSantri]);

  const totalPages = Math.max(1, Math.ceil(scopedSantri.length / PAGE_SIZE));
  const paged = useMemo(
    () => scopedSantri.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [scopedSantri, page]
  );

  const unitTitle = effectiveUnit === "ALL" ? "Semua Unit" : `Unit ${effectiveUnit}`;

  return (
    <RoleShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Rekap & Ekspor Akademik KMI
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Laporan kehadiran per mata pelajaran, kelayakan ujian, skor KMI, prestasi & pelanggaran KBM.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportKmiRekapExcel(
                  scopedSantri,
                  scopedAbsensi,
                  scopedPenilaian,
                  kmiHolidays,
                  settings,
                  unitTitle,
                  kmiMapelList,
                  kmiJurnalList
                )
              }
              className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => exportKmiRekapPdf(scopedSantri, scopedAbsensi, kmiHolidays, settings, unitTitle, kmiMapelList)}
              className="px-3.5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          </div>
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
              placeholder="Cari santri..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            />
          </div>

          {activeRole === "SUPER_ADMIN" && (
            <select
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value as "ALL" | "Putra" | "Putri");
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            >
              <option value="ALL">Semua Unit</option>
              <option value="Putra">Unit Putra</option>
              <option value="Putri">Unit Putri</option>
            </select>
          )}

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
        </div>

        <Card className="p-3 sm:p-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E2EBF4] dark:border-slate-800 text-left text-[11px] text-[#64748B] uppercase">
                <th className="py-2 pr-3">Santri</th>
                <th className="py-2 px-2">Kelas</th>
                <th className="py-2 px-2">Skor KMI</th>
                <th className="py-2 px-2">Status KMI</th>
                <th className="py-2 px-2">H / T / I / S / A (Total)</th>
                <th className="py-2 px-2">Hadir %</th>
                <th className="py-2 px-2">Mapel Kritis</th>
                <th className="py-2 px-2">Syarat Ujian</th>
                <th className="py-2 pl-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {paged.map((s) => {
                const st = calculateKmiStatsForSantri(s, kmiAbsensiList, kmiHolidays, settings, kmiMapelList);
                return (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-bold text-[#172033] dark:text-slate-100 whitespace-nowrap">
                      <div>{s.name}</div>
                      <div className="text-[10px] font-normal text-[#64748B]">{s.nis}</div>
                    </td>
                    <td className="py-2.5 px-2">{s.class}</td>
                    <td className="py-2.5 px-2 font-black text-[#1B4D3E]">{formatKmiScore3(st.kmiScore)}</td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.statusInfo.bg} ${st.statusInfo.border} ${st.statusInfo.textClass}`}
                      >
                        {st.statusInfo.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 font-mono">
                      {st.hadirJp}/{st.terlambatJp}/{st.izinJp}/{st.sakitJp}/{st.alpaJp} ({st.wajibJp})
                    </td>
                    <td className="py-2.5 px-2 font-bold">{st.attendancePct.toFixed(1)}%</td>
                    <td className="py-2.5 px-2">
                      {st.mapelWarnings.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {st.mapelWarnings.length} mapel
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      {st.statusInfo.examWarning ? (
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
                        href={`/kmi/santri/detail?id=${encodeURIComponent(s.id)}`}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF7EE] border border-[#C5A059]/30 text-[11px] font-bold text-[#A8833E]"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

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
