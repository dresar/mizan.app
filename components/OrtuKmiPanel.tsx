"use client";

import React, { useMemo } from "react";
import { AlertTriangle, Award, BookOpen, CalendarCheck, CheckCircle2, FileWarning, ShieldAlert, Ticket } from "lucide-react";
import type { AppSettings, Santri } from "@/lib/mock-data";
import type {
  KmiAbsensiRecord,
  KmiHolidayRecord,
  KmiIzinSekolahRecord,
  KmiMapelRecord,
  KmiPenilaianRecord,
} from "@/lib/kmi-types";
import { calculateKmiStatsForSantri, formatKmiScore3, getKmiStatusBadgeClass } from "@/lib/kmi-utils";

interface OrtuKmiPanelProps {
  santri: Santri;
  kmiAbsensi: KmiAbsensiRecord[];
  kmiIzin: KmiIzinSekolahRecord[];
  kmiPenilaian: KmiPenilaianRecord[];
  kmiHolidays: KmiHolidayRecord[];
  kmiMapel?: KmiMapelRecord[];
  settings?: AppSettings;
}

function KmiPerMapelCards({
  stats,
  compact = false,
}: {
  stats: ReturnType<typeof calculateKmiStatsForSantri>;
  compact?: boolean;
}) {
  if (stats.perMapel.length === 0) {
    return (
      <p className="text-xs text-[#64748B] dark:text-slate-400">
        Belum ada data kehadiran per mata pelajaran.
      </p>
    );
  }
  return (
    <div className={`grid grid-cols-1 ${compact ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"} gap-2.5`}>
      {stats.perMapel.map((m) => (
        <div
          key={`${m.mapelId || m.mapelName}`}
          className={`p-3 rounded-2xl border ${m.bg} ${m.border} space-y-1.5`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">{m.mapelName}</p>
              {m.kelompok && (
                <p className="text-[10px] text-[#64748B] dark:text-slate-400">{m.kelompok}</p>
              )}
            </div>
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border bg-white/70 ${m.textClass} ${m.border} shrink-0`}>
              {m.label}
            </span>
          </div>
          <p className={`text-lg font-black font-mono ${m.textClass}`}>
            {m.totalSessions > 0 ? `${m.attendancePct.toFixed(1)}%` : "-"}
          </p>
          <p className="text-[10px] text-[#64748B] dark:text-slate-400 font-mono">
            ({m.hadir} / {m.totalSessions}) sesi hadir × 100%
          </p>
          <div className="flex flex-wrap gap-1 text-[9px] font-bold text-[#64748B] dark:text-slate-400">
            {m.terlambat > 0 && <span className="px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/50">T: {m.terlambat}</span>}
            {m.izin > 0 && <span className="px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/50">I: {m.izin}</span>}
            {m.sakit > 0 && <span className="px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/50">S: {m.sakit}</span>}
            {m.alpa > 0 && <span className="px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/50">A: {m.alpa}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

function KmiAssessmentList({
  title,
  items,
  type,
}: {
  title: string;
  items: KmiPenilaianRecord[];
  type: "PRESTASI" | "PELANGGARAN";
}) {
  const isPrestasi = type === "PRESTASI";
  return (
    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-100">
        {isPrestasi ? (
          <Award className="w-4 h-4 text-emerald-600" />
        ) : (
          <ShieldAlert className="w-4 h-4 text-rose-600" />
        )}
        <span>{title} ({items.length})</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          {isPrestasi ? "Belum ada prestasi akademik KBM." : "Tidak ada pelanggaran KBM."}
        </p>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {items.map((p) => (
            <div
              key={p.id}
              className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                isPrestasi
                  ? "bg-emerald-50/50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/50"
                  : "bg-rose-50/50 border-rose-200 dark:bg-rose-950/20 dark:border-rose-900/50"
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100">{p.indicatorText}</p>
                <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                  {p.category}
                  {p.mapelName ? ` • Mapel: ${p.mapelName}` : ""}
                  {p.date ? ` • ${p.date}` : ""}
                  {p.jpRange ? ` (${p.jpRange})` : ""}
                </p>
                {p.petugasName && (
                  <p className="text-[10px] text-[#94A3B8]">Guru: {p.petugasName}</p>
                )}
                {p.followUp && (
                  <p className="text-[10px] text-[#475569] dark:text-slate-300">
                    Tindak lanjut: {p.followUp}
                  </p>
                )}
                {p.notes && <p className="text-[10px] text-[#64748B] dark:text-slate-400 italic">{p.notes}</p>}
              </div>
              <span
                className={`text-xs font-black shrink-0 ${
                  isPrestasi ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"
                }`}
              >
                {p.score > 0 ? "+" : ""}
                {formatKmiScore3(p.score)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrtuKmiPanel({
  santri,
  kmiAbsensi,
  kmiIzin,
  kmiPenilaian,
  kmiHolidays,
  kmiMapel = [],
  settings,
}: OrtuKmiPanelProps) {
  const stats = useMemo(
    () => calculateKmiStatsForSantri(santri, kmiAbsensi, kmiHolidays, settings, kmiMapel),
    [santri, kmiAbsensi, kmiHolidays, settings, kmiMapel]
  );

  const prestasiList = useMemo(
    () => kmiPenilaian.filter((p) => p.type === "PRESTASI").slice().sort((a, b) => b.date.localeCompare(a.date)),
    [kmiPenilaian]
  );
  const pelanggaranList = useMemo(
    () => kmiPenilaian.filter((p) => p.type === "PELANGGARAN").slice().sort((a, b) => b.date.localeCompare(a.date)),
    [kmiPenilaian]
  );

  const dailySummary = useMemo(() => {
    const map = new Map<string, KmiAbsensiRecord[]>();
    for (const a of kmiAbsensi) {
      if (!map.has(a.date)) map.set(a.date, []);
      map.get(a.date)!.push(a);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 14);
  }, [kmiAbsensi]);

  return (
    <div className="space-y-4">
      {stats.statusInfo.examWarning && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-black text-rose-800">
              Peringatan Syarat Kehadiran Ujian KMI
            </p>
            <p className="text-xs text-rose-700 mt-0.5">{stats.statusInfo.examWarningReason}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Skor Akademik KMI</p>
          <p className="text-lg font-black text-[#1B4D3E] mt-1">{formatKmiScore3(stats.kmiScore)}</p>
          <span
            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${stats.statusInfo.bg} ${stats.statusInfo.border} ${stats.statusInfo.textClass}`}
          >
            {stats.statusInfo.status}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Kehadiran KBM</p>
          <p className="text-lg font-black text-[#172033] dark:text-slate-100 mt-1">{stats.attendancePct.toFixed(1)}%</p>
          <p className="text-[11px] text-[#64748B]">
            {stats.hadirJp} / {stats.wajibJp} sesi KBM
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Terlambat / Izin / Sakit / Alpa</p>
          <p className="text-lg font-black text-[#172033] dark:text-slate-100 mt-1">
            {stats.terlambatJp} / {stats.izinJp} / {stats.sakitJp} / {stats.alpaJp}
          </p>
          <p className="text-[11px] text-[#64748B]">Satuan sesi KBM</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Syarat Ujian</p>
          <div className="flex items-center gap-1.5 mt-1">
            {stats.statusInfo.examWarning ? (
              <>
                <FileWarning className="w-4 h-4 text-rose-600" />
                <span className="text-xs font-black text-rose-700">Peringatan</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-black text-emerald-700">Memenuhi</span>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            Minimal {settings?.kmiMinAttendancePct ?? 75}% per mata pelajaran
          </p>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-100">
          <BookOpen className="w-4 h-4 text-[#1B4D3E]" />
          <span>Persentase Kehadiran per Mata Pelajaran</span>
        </div>
        <KmiPerMapelCards stats={stats} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <KmiAssessmentList title="Prestasi Akademik KBM" items={prestasiList} type="PRESTASI" />
        <KmiAssessmentList title="Pelanggaran Tata Tertib KBM" items={pelanggaranList} type="PELANGGARAN" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-100">
            <CalendarCheck className="w-4 h-4 text-[#1B4D3E]" />
            <span>Presensi KBM Terbaru</span>
          </div>
          {dailySummary.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada data absensi KBM.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {dailySummary.map(([tgl, items]) => (
                <div key={tgl} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2EBF4] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#172033] dark:text-slate-100">{tgl}</span>
                  <div className="flex flex-wrap gap-1">
                    {items
                      .slice()
                      .sort((a, b) => a.jpSlot - b.jpSlot)
                      .map((it) => (
                        <span
                          key={it.id}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getKmiStatusBadgeClass(it.status)}`}
                        >
                          JP{it.jpSlot}{it.mapelName ? ` ${it.mapelName}` : ""}: {it.status}
                        </span>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {kmiIzin.length > 0 && (
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-100">
              <Ticket className="w-4 h-4 text-[#1B4D3E]" />
              <span>Riwayat Izin Sekolah KMI</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {kmiIzin.slice(0, 8).map((iz) => (
                <div key={iz.id} className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2EBF4] dark:border-slate-700 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#172033] dark:text-slate-100">{iz.date}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {iz.approvalStatus}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-[#1B4D3E]">
                    {iz.status} (JP {iz.jpStart}-{iz.jpEnd})
                  </p>
                  <p className="text-[11px] text-[#64748B] truncate">{iz.alasan || "-"}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function OrtuKmiPermanentSummary({
  santri,
  kmiAbsensi,
  kmiPenilaian,
  kmiHolidays,
  kmiMapel = [],
  settings,
}: Omit<OrtuKmiPanelProps, "kmiIzin">) {
  const stats = useMemo(
    () => calculateKmiStatsForSantri(santri, kmiAbsensi, kmiHolidays, settings, kmiMapel),
    [santri, kmiAbsensi, kmiHolidays, settings, kmiMapel]
  );
  const prestasi = useMemo(
    () => kmiPenilaian.filter((p) => p.type === "PRESTASI").slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3),
    [kmiPenilaian]
  );
  const pelanggaran = useMemo(
    () => kmiPenilaian.filter((p) => p.type === "PELANGGARAN").slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3),
    [kmiPenilaian]
  );

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-[#E2EBF4] dark:border-slate-800 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#1B4D3E]" />
          <div>
            <h3 className="text-sm font-bold text-[#172033] dark:text-slate-100">
              Kehadiran KBM KMI per Mata Pelajaran
            </h3>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Persentase kehadiran terkini dan status ambang batas ujian
            </p>
          </div>
        </div>
        {stats.statusInfo.examWarning && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Peringatan Syarat Ujian
          </span>
        )}
      </div>

      <KmiPerMapelCards stats={stats} compact />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2EBF4] dark:border-slate-700">
          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase mb-1.5">
            Prestasi Akademik KBM Terbaru
          </p>
          {prestasi.length === 0 ? (
            <p className="text-[11px] text-[#64748B]">Belum ada prestasi akademik KBM.</p>
          ) : (
            <div className="space-y-1.5">
              {prestasi.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold text-[#172033] dark:text-slate-100 truncate">{p.indicatorText}</p>
                    <p className="text-[10px] text-[#64748B]">
                      {p.mapelName || p.category} • {p.date}{p.petugasName ? ` • ${p.petugasName}` : ""}
                    </p>
                  </div>
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                    +{formatKmiScore3(p.score)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2EBF4] dark:border-slate-700">
          <p className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase mb-1.5">
            Pelanggaran KBM Terbaru
          </p>
          {pelanggaran.length === 0 ? (
            <p className="text-[11px] text-[#64748B]">Tidak ada pelanggaran KBM.</p>
          ) : (
            <div className="space-y-1.5">
              {pelanggaran.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold text-[#172033] dark:text-slate-100 truncate">{p.indicatorText}</p>
                    <p className="text-[10px] text-[#64748B]">
                      {p.mapelName || p.category} • {p.date}{p.petugasName ? ` • ${p.petugasName}` : ""}
                    </p>
                    {p.followUp && (
                      <p className="text-[10px] text-[#64748B]">Tindak lanjut: {p.followUp}</p>
                    )}
                  </div>
                  <span className="font-mono font-black text-rose-700 dark:text-rose-300 shrink-0">
                    {formatKmiScore3(p.score)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
