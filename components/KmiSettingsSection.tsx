"use client";

import React from "react";
import { GraduationCap } from "lucide-react";
import type { AppSettings } from "@/lib/mock-data";
import { Card } from "@/components/ui/Card";

interface KmiSettingsSectionProps {
  formState: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

export function KmiSettingsSection({ formState, onChange }: KmiSettingsSectionProps) {
  const numField = (
    label: string,
    key: keyof AppSettings,
    fallback: number,
    step = "0.001"
  ) => (
    <div className="space-y-1">
      <label className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 uppercase block">
        {label}
      </label>
      <input
        type="number"
        step={step}
        value={(formState[key] as number | undefined) ?? fallback}
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          onChange({ [key]: Number.isFinite(val) ? val : fallback });
        }}
        className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#1B4D3E]"
      />
    </div>
  );

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2.5 border-b border-[#E2EBF4] dark:border-slate-800 pb-3">
        <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B4D3E] dark:text-emerald-400 flex items-center justify-center shrink-0">
          <GraduationCap className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#172033] dark:text-slate-100">
            Pengaturan Akademik & Kurikulum (KMI)
          </h3>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Skor KMI terpisah dari skor Pengasuhan, mencakup bobot JP, SP KMI, dan syarat kehadiran ujian.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {numField("Skor Awal KMI", "kmiBaseScore", 70, "0.5")}
        {numField("Skor Maksimal KMI", "kmiMaxScore", 100, "0.5")}
        {numField("Batas Minimal Aman (< Awal -> Pembinaan)", "kmiPembinaanMin", 55, "0.5")}
        {numField("Batas Minimal Pembinaan (< -> SP 1 KMI)", "kmiSp1Min", 40, "0.5")}
        {numField("Batas Minimal SP 1 KMI (< -> SP 2 KMI)", "kmiSp2Min", 25, "0.5")}
        {numField("Syarat Hadir Ujian / Batas Kritis (%)", "kmiMinAttendancePct", 75, "1")}
        {numField("Ambang Batas Aman Mapel (%)", "kmiSafeAttendancePct", 80, "1")}
        {numField("Maksimal Alpa Ujian (JP)", "kmiMaxAlpaJpUjian", 12, "1")}
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 uppercase block">
            Tahun Ajaran KMI
          </label>
          <input
            type="text"
            value={formState.kmiAcademicYear ?? ""}
            onChange={(e) => onChange({ kmiAcademicYear: e.target.value })}
            placeholder="2026/2027"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#1B4D3E]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#64748B] dark:text-slate-400 uppercase block">
            Semester Aktif (Rapor & KMI)
          </label>
          <input
            type="text"
            value={formState.activeSemester ?? ""}
            onChange={(e) => onChange({ activeSemester: e.target.value })}
            placeholder="Ganjil 2026/2027"
            className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#1B4D3E]"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-[#E2EBF4] dark:border-slate-800">
        <p className="text-[11px] font-bold text-[#172033] dark:text-slate-200 mb-2">
          Bobot Poin Per Jam Pelajaran (JP)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {numField("Hadir / JP", "kmiAbsenHadirScore", 0.01)}
          {numField("Terlambat / JP", "kmiAbsenTerlambatScore", -0.01)}
          {numField("Izin / JP", "kmiAbsenIzinScore", 0)}
          {numField("Sakit / JP", "kmiAbsenSakitScore", 0)}
          {numField("Alpa / JP", "kmiAbsenAlpaScore", -0.05)}
        </div>
      </div>

      <div className="pt-2 border-t border-[#E2EBF4] dark:border-slate-800">
        <p className="text-[11px] font-bold text-[#172033] dark:text-slate-200 mb-2">
          Bobot Default Prestasi & Pelanggaran Akademik KMI
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {numField("Prestasi Ringan", "kmiPrestasiRingan", 0.05)}
          {numField("Prestasi Sedang", "kmiPrestasiSedang", 0.1)}
          {numField("Prestasi Berat", "kmiPrestasiBerat", 0.25)}
          {numField("Pelanggaran Ringan", "kmiPelanggaranRingan", -0.05)}
          {numField("Pelanggaran Sedang", "kmiPelanggaranSedang", -0.1)}
          {numField("Pelanggaran Berat", "kmiPelanggaranBerat", -0.25)}
        </div>
      </div>
    </Card>
  );
}
