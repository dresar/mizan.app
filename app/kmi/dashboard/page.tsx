"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Award, CalendarCheck, FileSpreadsheet, GraduationCap, Ticket, TrendingUp, Users } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { calculateKmiStatsForSantri, formatKmiScore3, getKmiDayLabel, getWibTodayDate } from "@/lib/kmi-utils";

export default function KmiDashboardPage() {
  const {
    activeRole,
    santriList,
    kmiAbsensiList,
    kmiIzinList,
    kmiPenilaianList,
    kmiHolidays,
    kmiMapelList,
    kmiJadwalList,
    kmiJurnalList,
    settings,
  } = useMizan();

  const [unitFilter, setUnitFilter] = useState<"ALL" | "Putra" | "Putri">("ALL");

  const effectiveUnit = unitFilter;

  const scopedSantri = useMemo(() => {
    if (effectiveUnit === "ALL") return santriList;
    return santriList.filter((s) => s.gender === effectiveUnit);
  }, [santriList, effectiveUnit]);

  const enriched = useMemo(
    () =>
      scopedSantri.map((s) => ({
        santri: s,
        stats: calculateKmiStatsForSantri(s, kmiAbsensiList, kmiHolidays, settings, kmiMapelList),
      })),
    [scopedSantri, kmiAbsensiList, kmiHolidays, settings, kmiMapelList]
  );

  const avgScore = useMemo(() => {
    if (!enriched.length) return 70;
    return enriched.reduce((sum, x) => sum + x.stats.kmiScore, 0) / enriched.length;
  }, [enriched]);

  const avgAttendance = useMemo(() => {
    const withWajib = enriched.filter((x) => x.stats.wajibJp > 0);
    if (!withWajib.length) return 100;
    return withWajib.reduce((sum, x) => sum + x.stats.attendancePct, 0) / withWajib.length;
  }, [enriched]);

  const examWarnings = useMemo(
    () => enriched.filter((x) => x.stats.statusInfo.examWarning),
    [enriched]
  );

  const pembinaanList = useMemo(
    () => enriched.filter((x) => x.stats.statusInfo.status !== "Aman"),
    [enriched]
  );

  const pendingIzinCount = useMemo(
    () =>
      kmiIzinList.filter(
        (z) => z.approvalStatus === "MENUNGGU" && (effectiveUnit === "ALL" || z.gender === effectiveUnit)
      ).length,
    [kmiIzinList, effectiveUnit]
  );

  const todayInfo = useMemo(
    () =>
      getKmiDayLabel(
        getWibTodayDate(),
        effectiveUnit === "ALL" ? "" : effectiveUnit,
        kmiHolidays,
        kmiJadwalList
      ),
    [effectiveUnit, kmiHolidays, kmiJadwalList]
  );

  const recentJurnal = useMemo(
    () =>
      kmiJurnalList
        .filter((j) => effectiveUnit === "ALL" || j.gender === effectiveUnit || j.gender === "Semua")
        .slice()
        .sort((a, b) => `${b.date}-${b.jpSlot}`.localeCompare(`${a.date}-${a.jpSlot}`))
        .slice(0, 10),
    [kmiJurnalList, effectiveUnit]
  );

  const unitLabel = effectiveUnit === "ALL" ? "Putra & Putri" : `Unit ${effectiveUnit}`;

  return (
    <RoleShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Dashboard Kurikulum & Akademik KMI
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Kulliyyatul Mu&apos;allimin Al-Islamiyyah / Kulliyyatul Mu&apos;allimat Al-Islamiyyah • {todayInfo.dayName}, {getWibTodayDate()} ({todayInfo.expectedJp === 0 ? todayInfo.holidayNote || "Libur Sekolah" : `${todayInfo.expectedJp} JP Terjadwal`}) • {unitLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href="/kmi/analitik"
              className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-[#065F46] dark:text-emerald-300 inline-flex items-center gap-1.5 hover:bg-emerald-100"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Analitik & EWS</span>
            </Link>
            {(activeRole === "SUPER_ADMIN" || activeRole === "KMI") && (
              <>
                {(["ALL", "Putra", "Putri"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnitFilter(u)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      unitFilter === u
                        ? "bg-[#1B4D3E] text-white"
                        : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
                    }`}
                  >
                    {u === "ALL" ? "Semua" : u}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#64748B] uppercase">Santri KMI</span>
              <Users className="w-4 h-4 text-[#1B4D3E]" />
            </div>
            <p className="text-xl font-black text-[#172033] dark:text-slate-100 mt-1">{scopedSantri.length}</p>
            <p className="text-[11px] text-[#64748B]">{unitLabel}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#64748B] uppercase">Rata Skor KMI</span>
              <GraduationCap className="w-4 h-4 text-[#1B4D3E]" />
            </div>
            <p className="text-xl font-black text-[#1B4D3E] mt-1">{formatKmiScore3(avgScore)}</p>
            <p className="text-[11px] text-[#64748B]">Terpisah dari skor Pengasuhan</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#64748B] uppercase">Kehadiran JP</span>
              <CalendarCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xl font-black text-emerald-700 mt-1">{avgAttendance.toFixed(1)}%</p>
            <p className="text-[11px] text-[#64748B]">{kmiPenilaianList.length} catatan akademik</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#64748B] uppercase">Peringatan Ujian</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-xl font-black text-rose-600 mt-1">{examWarnings.length}</p>
            <p className="text-[11px] text-[#64748B]">Izin pending: {pendingIzinCount}</p>
          </Card>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3.5">
          {(activeRole === "KMI" || activeRole === "SUPER_ADMIN") && (
            <Link href="/kmi/kurikulum" className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 hover:border-[#1B4D3E] transition-colors flex items-center gap-2.5">
              <GraduationCap className="w-5 h-5 text-[#1B4D3E] shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100">Kurikulum</p>
                <p className="text-[10px] text-[#64748B]">Mapel & Jadwal KBM</p>
              </div>
            </Link>
          )}
          {(activeRole === "KMI" || activeRole === "SUPER_ADMIN") && (
            <Link href="/kmi/absen" className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 hover:border-[#1B4D3E] transition-colors flex items-center gap-2.5">
              <CalendarCheck className="w-5 h-5 text-[#1B4D3E] shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100">Absen</p>
                <p className="text-[10px] text-[#64748B]">Presensi per Mapel / JP</p>
              </div>
            </Link>
          )}
          {(activeRole === "KMI" || activeRole === "SUPER_ADMIN") && (
            <Link href="/kmi/izin" className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 hover:border-[#1B4D3E] transition-colors flex items-center gap-2.5">
              <Ticket className="w-5 h-5 text-[#C5A059] shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100">Izin</p>
                <p className="text-[10px] text-[#64748B]">Persetujuan KMI mandiri</p>
              </div>
            </Link>
          )}
          {(activeRole === "KMI" || activeRole === "SUPER_ADMIN" || activeRole === "GURU") && (
            <Link href="/kmi/penilaian" className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 hover:border-[#1B4D3E] transition-colors flex items-center gap-2.5">
              <Award className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100">Penilaian</p>
                <p className="text-[10px] text-[#64748B]">Prestasi & pelanggaran KMI</p>
              </div>
            </Link>
          )}
          <Link href="/kmi/rekap" className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 hover:border-[#1B4D3E] transition-colors flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#172033] dark:text-slate-100">Rekap</p>
              <p className="text-[10px] text-[#64748B]">Ekspor Excel & PDF</p>
            </div>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100">
                Peringatan Batas Syarat Ujian ({examWarnings.length})
              </h2>
              <Link href="/kmi/santri" className="text-[11px] font-bold text-[#1B4D3E] hover:underline">
                Detail
              </Link>
            </div>
            {examWarnings.length === 0 ? (
              <p className="text-xs text-[#64748B]">Semua santri memenuhi syarat minimum kehadiran ujian KMI.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {examWarnings.slice(0, 10).map(({ santri, stats }) => (
                  <div key={santri.id} className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#172033] truncate">
                        {santri.name} ({santri.class})
                      </p>
                      <p className="text-[11px] text-rose-700 truncate">{stats.statusInfo.examWarningReason}</p>
                    </div>
                    <Link
                      href={`/kmi/santri/detail?id=${encodeURIComponent(santri.id)}`}
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-[11px] font-bold text-rose-700 shrink-0"
                    >
                      Detail
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100">
                Pembinaan & SP Akademik KMI ({pembinaanList.length})
              </h2>
              {activeRole !== "PENGASUHAN" ? (
                <Link href="/kmi/penilaian" className="text-[11px] font-bold text-[#1B4D3E] hover:underline">
                  Penilaian
                </Link>
              ) : (
                <Link href="/kmi/analitik" className="text-[11px] font-bold text-[#1B4D3E] hover:underline">
                  Analitik
                </Link>
              )}
            </div>
            {pembinaanList.length === 0 ? (
              <p className="text-xs text-[#64748B]">Tidak ada santri dalam status Pembinaan atau SP KMI.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {pembinaanList.slice(0, 10).map(({ santri, stats }) => (
                  <div key={santri.id} className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#172033] truncate">
                        {santri.name} ({santri.class})
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Skor KMI: {formatKmiScore3(stats.kmiScore)} | {stats.statusInfo.status}
                      </p>
                    </div>
                    <Link
                      href={`/kmi/santri/detail?id=${encodeURIComponent(santri.id)}`}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-[#172033] shrink-0"
                    >
                      Detail
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100">
              Jurnal Materi KBM Terbaru ({recentJurnal.length})
            </h2>
            {activeRole !== "PENGASUHAN" && (
              <Link href="/kmi/absen" className="text-[11px] font-bold text-[#1B4D3E] hover:underline">
                Input / Lihat
              </Link>
            )}
          </div>
          {recentJurnal.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada jurnal materi KBM yang tercatat.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {recentJurnal.map((j) => (
                <div key={j.id} className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2EBF4] dark:border-slate-700 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#172033] dark:text-slate-100">
                      {j.date} • Kelas {j.class} • JP {j.jpSlot}
                    </span>
                    <span className="text-[10px] font-bold text-[#1B4D3E] dark:text-emerald-300">
                      {j.mapelName || "-"}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-slate-300">{j.materi || "Materi belum diisi"}</p>
                  <p className="text-[10px] text-[#94A3B8]">
                    {j.guruName || "Guru pengampu"} {j.semester ? `• ${j.semester}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </RoleShell>
  );
}
