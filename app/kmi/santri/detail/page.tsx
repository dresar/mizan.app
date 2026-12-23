"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, Award, CalendarCheck, Download, Info, Ticket, Trash2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import {
  calculateKmiStatsForSantri,
  formatKmiScore3,
  getKmiStatusBadgeClass,
  getSantriExternalHints,
  getWibTodayDate,
} from "@/lib/kmi-utils";
import { exportKmiRekapPdf } from "@/lib/kmi-export";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

function KmiSantriDetailInner() {
  const params = useSearchParams();
  const id = params.get("id") || "";
  const [busyDeleteId, setBusyDeleteId] = useState<string | null>(null);

  const {
    activeRole,
    currentUser,
    santriList,
    kmiAbsensiList,
    kmiIzinList,
    kmiPenilaianList,
    kmiHolidays,
    kmiMapelList,
    perizinanList,
    kesehatanList,
    settings,
    deleteKmiPenilaianItem,
  } = useMizan();

  const handleDeletePenilaian = async (itemId: string) => {
    if (busyDeleteId) return;
    setBusyDeleteId(itemId);
    try {
      await deleteKmiPenilaianItem(itemId);
    } finally {
      setBusyDeleteId(null);
    }
  };

  const santri = useMemo(() => santriList.find((s) => s.id === id), [santriList, id]);

  const forbidden =
    (activeRole === "PENGASUHAN" || activeRole === "GURU") &&
    santri &&
    currentUser?.gender &&
    santri.gender !== currentUser.gender;

  const stats = useMemo(
    () => (santri ? calculateKmiStatsForSantri(santri, kmiAbsensiList, kmiHolidays, settings, kmiMapelList) : null),
    [santri, kmiAbsensiList, kmiHolidays, settings, kmiMapelList]
  );

  const santriAbsensi = useMemo(
    () => kmiAbsensiList.filter((a) => a.santriId === id),
    [kmiAbsensiList, id]
  );
  const santriIzin = useMemo(
    () => kmiIzinList.filter((z) => z.santriId === id),
    [kmiIzinList, id]
  );
  const santriPenilaian = useMemo(
    () => kmiPenilaianList.filter((p) => p.santriId === id),
    [kmiPenilaianList, id]
  );

  if (!santri || forbidden || !stats) {
    return (
      <div className="space-y-3">
        <Link href="/kmi/santri" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4D3E]">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali</span>
        </Link>
        <Card className="p-6 text-center text-xs text-[#64748B]">
          {forbidden ? "Akses ditolak untuk unit gender berbeda." : "Data santri tidak ditemukan."}
        </Card>
      </div>
    );
  }

  const hints = getSantriExternalHints(santri.id, getWibTodayDate(), perizinanList, kesehatanList);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/kmi/santri"
            className="px-3 py-1.5 rounded-xl border border-[#E2EBF4] bg-white text-xs font-bold text-[#172033] flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
          <div>
            <h1 className="text-base sm:text-lg font-serif font-black text-[#172033] dark:text-slate-100">
              {santri.name} ({santri.nis})
            </h1>
            <p className="text-xs text-[#64748B]">
              Kelas {santri.class} | Unit {santri.gender} | Wali: {santri.waliName || "-"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => exportKmiRekapPdf([santri], santriAbsensi, kmiHolidays, settings, santri.name, kmiMapelList)}
          className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh</span>
        </button>
      </div>

      {stats.statusInfo.examWarning && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-rose-800">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <div className="text-xs font-bold">
            Peringatan Syarat Ujian: {stats.statusInfo.examWarningReason}
          </div>
        </div>
      )}

      {(hints.hasIzinPengasuhan || hints.hasPoskestren) && (
        <div className="flex flex-wrap gap-2">
          {hints.hasIzinPengasuhan && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Info className="w-3.5 h-3.5" />
              {hints.izinLabel}: {hints.izinDetail}
            </span>
          )}
          {hints.hasPoskestren && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
              <Info className="w-3.5 h-3.5" />
              {hints.kesehatanLabel}: {hints.kesehatanDetail}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <Card className="p-3.5">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Skor KMI</p>
          <p className="text-xl font-black text-[#1B4D3E] mt-1">{formatKmiScore3(stats.kmiScore)}</p>
          <p className={`text-[11px] font-bold ${stats.statusInfo.textClass}`}>
            {stats.statusInfo.status}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Kehadiran JP</p>
          <p className="text-xl font-black text-[#172033] mt-1">{stats.attendancePct.toFixed(2)}%</p>
          <p className="text-[11px] text-[#64748B]">
            {stats.hadirJp} / {stats.wajibJp} JP
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Hari Efektif</p>
          <p className="text-xl font-black text-[#172033] mt-1">{stats.effectiveDays.toFixed(2)}</p>
          <p className="text-[11px] text-[#64748B]">Proporsional per JP</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[10px] font-bold text-[#64748B] uppercase">Izin / Sakit / Alpa</p>
          <p className="text-xl font-black text-[#172033] mt-1">
            {stats.izinJp} / {stats.sakitJp} / {stats.alpaJp}
          </p>
          <p className="text-[11px] text-[#64748B]">Satuan Jam Pelajaran</p>
        </Card>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-100">
          <CalendarCheck className="w-4 h-4 text-[#1B4D3E]" />
          <span>Kehadiran per Mata Pelajaran ({stats.perMapel.length})</span>
        </div>
        {stats.perMapel.length === 0 ? (
          <p className="text-xs text-[#64748B]">Belum ada data kehadiran per mata pelajaran.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {stats.perMapel.map((m) => (
              <div key={m.mapelId || m.mapelName} className={`p-3 rounded-2xl border ${m.bg} ${m.border} space-y-1`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">{m.mapelName}</p>
                    {m.kelompok && <p className="text-[10px] text-[#64748B]">{m.kelompok}</p>}
                  </div>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border bg-white/70 ${m.textClass} ${m.border} shrink-0`}>
                    {m.label}
                  </span>
                </div>
                <p className={`text-lg font-black font-mono ${m.textClass}`}>
                  {m.totalSessions > 0 ? `${m.attendancePct.toFixed(1)}%` : "-"}
                </p>
                <p className="text-[10px] text-[#64748B] font-mono">
                  ({m.hadir}/{m.totalSessions}) sesi hadir × 100%
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
            <Award className="w-4 h-4 text-[#C5A059]" />
            <span>Riwayat Penilaian Akademik KMI ({santriPenilaian.length})</span>
          </div>
          {santriPenilaian.length === 0 ? (
            <p className="text-xs text-[#64748B]">Belum ada catatan prestasi/pelanggaran KMI.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {santriPenilaian.map((p) => (
                <div key={p.id} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172033] truncate">{p.indicatorText}</p>
                    <p className="text-[10px] text-[#64748B]">
                      {p.date} | {p.category}
                      {p.mapelName ? ` | ${p.mapelName}` : ""} | {p.score > 0 ? "+" : ""}
                      {formatKmiScore3(p.score)}
                    </p>
                    {p.followUp && (
                      <p className="text-[10px] text-[#64748B]">Tindak lanjut: {p.followUp}</p>
                    )}
                  </div>
                  {activeRole !== "PENGASUHAN" && (
                    <button
                      type="button"
                      disabled={busyDeleteId === p.id}
                      onClick={() => handleDeletePenilaian(p.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{busyDeleteId === p.id ? "..." : "Hapus"}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
            <CalendarCheck className="w-4 h-4 text-[#1B4D3E]" />
            <span>Log Absensi JP & Izin Sekolah ({santriAbsensi.length})</span>
          </div>
          {santriIzin.length > 0 && (
            <div className="space-y-1.5">
              {santriIzin.slice(0, 5).map((z) => (
                <div key={z.id} className="p-2 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/30 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#172033] flex items-center gap-1">
                    <Ticket className="w-3.5 h-3.5 text-[#A8833E]" />
                    {z.date} | {z.status} JP {z.jpStart}-{z.jpEnd}
                  </span>
                  <span className="font-bold text-[#1B4D3E]">{z.approvalStatus}</span>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {santriAbsensi.slice(0, 30).map((a) => (
              <div key={a.id} className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] flex items-center justify-between gap-2 text-xs">
                <span>
                  {a.date} - JP {a.jpSlot}{a.mapelName ? ` • ${a.mapelName}` : ""}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getKmiStatusBadgeClass(a.status)}`}>
                  {a.status} ({a.scoreImpact > 0 ? "+" : ""}
                  {formatKmiScore3(a.scoreImpact)})
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function KmiSantriDetailPage() {
  return (
    <RoleShell>
      <Suspense fallback={<div className="text-xs text-[#64748B]">Memuat data santri...</div>}>
        <KmiSantriDetailInner />
      </Suspense>
    </RoleShell>
  );
}
