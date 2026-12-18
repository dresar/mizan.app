"use client";

import React, { useMemo } from "react";
import { AlertTriangle, Award, CalendarCheck, CheckCircle2, FileWarning, Ticket } from "lucide-react";
import type { AppSettings, Santri } from "@/lib/mock-data";
import type { KmiAbsensiRecord, KmiHolidayRecord, KmiIzinSekolahRecord, KmiPenilaianRecord } from "@/lib/kmi-types";
import { calculateKmiStatsForSantri, formatKmiScore3, getKmiStatusBadgeClass } from "@/lib/kmi-utils";

interface OrtuKmiPanelProps {
  santri: Santri;
  kmiAbsensi: KmiAbsensiRecord[];
  kmiIzin: KmiIzinSekolahRecord[];
  kmiPenilaian: KmiPenilaianRecord[];
  kmiHolidays: KmiHolidayRecord[];
  settings?: AppSettings;
}

export function OrtuKmiPanel({
  santri,
  kmiAbsensi,
  kmiIzin,
  kmiPenilaian,
  kmiHolidays,
  settings,
}: OrtuKmiPanelProps) {
  const stats = useMemo(
    () => calculateKmiStatsForSantri(santri, kmiAbsensi, kmiHolidays, settings),
    [santri, kmiAbsensi, kmiHolidays, settings]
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
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4]">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Skor Akademik KMI</p>
          <p className="text-lg font-black text-[#1B4D3E] mt-1">{formatKmiScore3(stats.kmiScore)}</p>
          <span
            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${stats.statusInfo.bg} ${stats.statusInfo.border} ${stats.statusInfo.textClass}`}
          >
            {stats.statusInfo.status}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4]">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Kehadiran Sekolah</p>
          <p className="text-lg font-black text-[#172033] mt-1">{stats.attendancePct.toFixed(1)}%</p>
          <p className="text-[11px] text-[#64748B]">
            {stats.hadirJp} / {stats.wajibJp} JP ({stats.effectiveDays.toFixed(2)} hari)
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4]">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Izin / Sakit / Alpa</p>
          <p className="text-lg font-black text-[#172033] mt-1">
            {stats.izinJp} / {stats.sakitJp} / {stats.alpaJp}
          </p>
          <p className="text-[11px] text-[#64748B]">Satuan Jam Pelajaran (JP)</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4]">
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
            Minimal {settings?.kmiMinAttendancePct ?? 75}% hadir
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E2EBF4] space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
            <CalendarCheck className="w-4 h-4 text-[#1B4D3E]" />
            <span>Presensi Harian Sekolah Per JP</span>
          </div>
          {dailySummary.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada data absensi sekolah KMI.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {dailySummary.map(([tgl, items]) => (
                <div key={tgl} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#172033]">{tgl}</span>
                  <div className="flex flex-wrap gap-1">
                    {items
                      .slice()
                      .sort((a, b) => a.jpSlot - b.jpSlot)
                      .map((it) => (
                        <span
                          key={it.id}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getKmiStatusBadgeClass(it.status)}`}
                        >
                          JP{it.jpSlot}: {it.status}
                        </span>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E2EBF4] space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
            <Award className="w-4 h-4 text-[#C5A059]" />
            <span>Prestasi & Pelanggaran Akademik KMI</span>
          </div>
          {kmiPenilaian.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada catatan prestasi atau pelanggaran akademik KMI.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {kmiPenilaian.slice(0, 20).map((p) => (
                <div key={p.id} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172033]">{p.indicatorText}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {p.category} | {p.date} {p.jpRange ? `(${p.jpRange})` : ""}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-black shrink-0 ${
                      p.type === "PRESTASI" ? "text-emerald-700" : "text-rose-700"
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
      </div>

      {kmiIzin.length > 0 && (
        <div className="p-4 rounded-2xl bg-white border border-[#E2EBF4] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
            <Ticket className="w-4 h-4 text-[#1B4D3E]" />
            <span>Riwayat Izin Sekolah KMI</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {kmiIzin.slice(0, 8).map((iz) => (
              <div key={iz.id} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[#172033]">{iz.date}</span>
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
  );
}
