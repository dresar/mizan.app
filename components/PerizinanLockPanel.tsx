"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Lock,
  Unlock,
  CalendarClock,
  ShieldAlert,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  SlidersHorizontal
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Avatar } from "@/components/ui/Avatar";
import {
  countSantriPerizinan,
  formatLockDateTimeID,
  getAddMonthsDate,
  getNextSemesterStartDate,
  getRelativePresetDateTime,
  isGlobalIzinLocked,
  isSantriIzinLocked
} from "@/lib/perizinan-lock";

export function PerizinanLockPanel() {
  const {
    accessibleSantriList,
    perizinanList,
    settings,
    currentUser,
    updatePerizinanSettings,
    updateSantriIzinLock
  } = useMizan();

  const defaultScope =
    currentUser?.role === "PENGASUHAN" && currentUser?.gender
      ? currentUser.gender
      : "Semua";

  const [globalUntil, setGlobalUntil] = useState<string>(
    settings?.izinGlobalLockUntil || getRelativePresetDateTime(3)
  );
  const [globalReason, setGlobalReason] = useState<string>(
    settings?.izinGlobalLockReason || "Masa Ujian Pondok"
  );
  const [globalScope, setGlobalScope] = useState<string>(
    settings?.izinGlobalLockScope || defaultScope
  );
  const [frequentLimit, setFrequentLimit] = useState<number>(
    settings?.izinFrequentLimit || 3
  );
  const [isSavingGlobal, setIsSavingGlobal] = useState(false);

  const [santriSearch, setSantriSearch] = useState("");
  const [santriFilter, setSantriFilter] = useState<"ALL" | "LOCKED" | "FREQUENT">("ALL");
  const [lockingSantriId, setLockingSantriId] = useState<string | null>(null);
  const [lockUntilDate, setLockUntilDate] = useState<string>(getNextSemesterStartDate());
  const [lockReasonText, setLockReasonText] = useState<string>("Sering izin keluar pondok");
  const [savingSantriId, setSavingSantriId] = useState<string | null>(null);
  const settingsSyncKey = `${settings?.izinGlobalLockUntil || ""}|${settings?.izinGlobalLockReason || ""}|${settings?.izinGlobalLockScope || ""}|${settings?.izinFrequentLimit || ""}`;
  const [prevSettingsKey, setPrevSettingsKey] = useState(settingsSyncKey);

  if (settingsSyncKey !== prevSettingsKey) {
    setPrevSettingsKey(settingsSyncKey);
    if (settings?.izinGlobalLockUntil) setGlobalUntil(settings.izinGlobalLockUntil);
    if (settings?.izinGlobalLockReason) setGlobalReason(settings.izinGlobalLockReason);
    if (settings?.izinGlobalLockScope) setGlobalScope(settings.izinGlobalLockScope);
    if (settings?.izinFrequentLimit && settings.izinFrequentLimit > 0) setFrequentLimit(settings.izinFrequentLimit);
  }

  const globalStatus = useMemo(() => isGlobalIzinLocked(settings), [settings]);
  const izinCounts = useMemo(() => countSantriPerizinan(perizinanList), [perizinanList]);
  const activeLimit = settings?.izinFrequentLimit || frequentLimit || 3;

  const santriRows = useMemo(() => {
    return accessibleSantriList.map((s) => {
      const lockInfo = isSantriIzinLocked(s);
      const count = izinCounts[s.id] || 0;
      const isFrequent = count >= activeLimit;
      return { santri: s, lockInfo, count, isFrequent };
    });
  }, [accessibleSantriList, izinCounts, activeLimit]);

  const lockedCount = useMemo(
    () => santriRows.filter((r) => r.lockInfo.locked).length,
    [santriRows]
  );
  const frequentCount = useMemo(
    () => santriRows.filter((r) => r.isFrequent).length,
    [santriRows]
  );

  const filteredSantriRows = useMemo(() => {
    let rows = santriRows;
    if (santriFilter === "LOCKED") {
      rows = rows.filter((r) => r.lockInfo.locked);
    } else if (santriFilter === "FREQUENT") {
      rows = rows.filter((r) => r.isFrequent);
    }
    if (santriSearch.trim()) {
      const q = santriSearch.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.santri.name.toLowerCase().includes(q) ||
          r.santri.class.toLowerCase().includes(q) ||
          r.santri.nis.toLowerCase().includes(q)
      );
    }
    return [...rows].sort((a, b) => {
      if (a.lockInfo.locked !== b.lockInfo.locked) return a.lockInfo.locked ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return a.santri.name.localeCompare(b.santri.name);
    });
  }, [santriRows, santriFilter, santriSearch]);

  const handleSaveGlobalLock = async (activate: boolean) => {
    if (activate && !globalUntil) return;
    setIsSavingGlobal(true);
    await updatePerizinanSettings({
      izinGlobalLockActive: activate,
      izinGlobalLockUntil: activate ? globalUntil : "",
      izinGlobalLockReason: activate ? globalReason || "Masa Ujian Pondok" : "",
      izinGlobalLockScope: globalScope || "Semua",
      izinFrequentLimit: frequentLimit > 0 ? frequentLimit : 3
    });
    setIsSavingGlobal(false);
  };

  const handleSaveFrequentLimit = async () => {
    setIsSavingGlobal(true);
    await updatePerizinanSettings({
      izinGlobalLockActive: Boolean(globalStatus.locked),
      izinGlobalLockUntil: settings?.izinGlobalLockUntil || "",
      izinGlobalLockReason: settings?.izinGlobalLockReason || "",
      izinGlobalLockScope: settings?.izinGlobalLockScope || "Semua",
      izinFrequentLimit: frequentLimit > 0 ? frequentLimit : 3
    });
    setIsSavingGlobal(false);
  };

  const openLockFormForSantri = (santriId: string, defaultReason?: string) => {
    setLockingSantriId(santriId);
    setLockUntilDate(getNextSemesterStartDate());
    setLockReasonText(defaultReason || "Sering izin keluar pondok");
  };

  const handleConfirmSantriLock = async (santriId: string) => {
    if (!lockUntilDate) return;
    setSavingSantriId(santriId);
    await updateSantriIzinLock({
      santriId,
      izinLockedUntil: lockUntilDate,
      izinLockReason: lockReasonText.trim() || "Pembatasan izin hingga semester berikutnya"
    });
    setSavingSantriId(null);
    setLockingSantriId(null);
  };

  const handleUnlockSantri = async (santriId: string) => {
    setSavingSantriId(santriId);
    await updateSantriIzinLock({
      santriId,
      izinLockedUntil: "",
      izinLockReason: ""
    });
    setSavingSantriId(null);
  };

  const nextSemesterPreview = useMemo(() => getNextSemesterStartDate(), []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div
          className={`mizan-card p-4 border ${
            globalStatus.locked
              ? "bg-rose-50/90 border-rose-200"
              : "bg-emerald-50/90 border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Status Izin Pondok
            </span>
            {globalStatus.locked ? (
              <Lock className="w-4 h-4 text-rose-600" />
            ) : (
              <Unlock className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <p
            className={`text-sm font-black mt-1 ${
              globalStatus.locked ? "text-rose-800" : "text-emerald-800"
            }`}
          >
            {globalStatus.locked ? "DIKUNCI SEMENTARA" : "TERBUKA NORMAL"}
          </p>
          <p className="text-[10px] text-[#64748B] mt-0.5 truncate">
            {globalStatus.locked
              ? `Terbuka ${formatLockDateTimeID(globalStatus.until)}`
              : "Santri boleh mengajukan izin"}
          </p>
        </div>

        <div className="mizan-card p-4 bg-white/95 border border-[#E2EBF4]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Santri Dikunci
            </span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-black text-[#172033] font-mono mt-1">{lockedCount}</p>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Otomatis terbuka sesuai jadwal
          </p>
        </div>

        <div className="mizan-card p-4 bg-white/95 border border-[#E2EBF4]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Sering Izin (≥ {activeLimit}x)
            </span>
            <Clock className="w-4 h-4 text-[#A8833E]" />
          </div>
          <p className="text-xl font-black text-[#A8833E] font-mono mt-1">{frequentCount}</p>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Pantauan intensif pengasuhan
          </p>
        </div>
      </div>

      <div className="mizan-card p-4 sm:p-5 bg-white/95 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E2EBF4]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#FAF7EE] border border-[#C5A059]/40 flex items-center justify-center text-[#854D0E] shrink-0">
              <CalendarClock className="w-4 h-4 text-[#C5A059]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">
                1. Kunci Izin Semua Santri (Contoh: Hari Ujian)
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Tutup pengajuan izin sementara hingga tanggal & jam tertentu, lalu otomatis terbuka sendiri
              </p>
            </div>
          </div>

          {globalStatus.locked && (
            <button
              type="button"
              disabled={isSavingGlobal}
              onClick={() => handleSaveGlobalLock(false)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Buka Kunci Sekarang</span>
            </button>
          )}
        </div>

        {globalStatus.locked && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">
                Kunci Massal Aktif ({globalStatus.scope}) — {globalStatus.reason}
              </p>
              <p className="text-[11px] text-rose-700">
                Izin wali santri ditutup dan otomatis terbuka pada{" "}
                <span className="font-bold">{formatLockDateTimeID(globalStatus.until)}</span>
                {globalStatus.lockedBy ? ` • Diset oleh ${globalStatus.lockedBy}` : ""}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <label className="text-[11px] font-bold text-[#172033] block">
              Berlaku Untuk
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["Semua", "Putra", "Putri"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setGlobalScope(sc)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    globalScope === sc
                      ? "bg-[#1B4D3E] text-white shadow-2xs"
                      : "bg-[#F8FAFC] text-[#64748B] border border-[#CBD5E1] hover:text-[#172033]"
                  }`}
                >
                  {sc === "Semua" ? "Semua Santri" : `Santri ${sc}`}
                </button>
              ))}
            </div>

            <label className="text-[11px] font-bold text-[#172033] block pt-1">
              Pilih Durasi Cepat
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: "1 Hari", days: 1 },
                { label: "3 Hari", days: 3 },
                { label: "1 Minggu", days: 7 },
                { label: "2 Minggu", days: 14 }
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => setGlobalUntil(getRelativePresetDateTime(preset.days))}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF7EE] hover:bg-[#F3ECD8] border border-[#C5A059]/40 text-[#854D0E] text-[11px] font-bold transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#172033] block">
                Otomatis Terbuka Pada (Tanggal & Jam)
              </label>
              <input
                type="datetime-local"
                value={globalUntil}
                onChange={(e) => setGlobalUntil(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl font-bold text-[#172033] focus:outline-none focus:border-[#1B4D3E]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#172033] block">
                Alasan Penutupan Izin
              </label>
              <div className="flex items-center gap-1.5 flex-wrap pb-1">
                {["Masa Ujian Pondok", "Persiapan Haflah / Acara", "Evaluasi Disiplin"].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setGlobalReason(chip)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                      globalReason === chip
                        ? "bg-[#1B4D3E] text-white border-[#1B4D3E]"
                        : "bg-white text-[#64748B] border-[#E2EBF4] hover:text-[#172033]"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={globalReason}
                onChange={(e) => setGlobalReason(e.target.value)}
                placeholder="Contoh: Ujian Akhir Semester Ganjil..."
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl text-[#172033] focus:outline-none focus:border-[#1B4D3E]"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2EBF4]">
          <button
            type="button"
            disabled={isSavingGlobal || !globalUntil}
            onClick={() => handleSaveGlobalLock(true)}
            className="px-4 py-2.5 rounded-2xl bg-[#1B4D3E] hover:bg-[#153e32] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
          >
            <Lock className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>
              {isSavingGlobal
                ? "Menyimpan..."
                : globalStatus.locked
                ? "Perbarui Jadwal Kunci"
                : "Kunci Semua Izin Sekarang"}
            </span>
          </button>
        </div>
      </div>

      <div className="mizan-card p-4 sm:p-5 bg-white/95 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E2EBF4]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">
                2. Kunci Izin Per Santri (Sering Izin / Pelanggaran)
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Kunci santri yang melanggar atau terlalu sering izin; otomatis terbuka di semester berikutnya
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#FAF7EE] px-3 py-1.5 rounded-2xl border border-[#C5A059]/40 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#A8833E]" />
            <span className="text-[11px] font-bold text-[#172033]">Batas Sering Izin:</span>
            <input
              type="number"
              min={1}
              max={20}
              value={frequentLimit}
              onChange={(e) => setFrequentLimit(Math.max(1, Number(e.target.value) || 1))}
              className="w-12 px-1.5 py-0.5 text-xs font-black text-center bg-white border border-[#CBD5E1] rounded-lg text-[#172033]"
            />
            <span className="text-[10px] text-[#64748B]">kali</span>
            <button
              type="button"
              disabled={isSavingGlobal}
              onClick={handleSaveFrequentLimit}
              className="px-2.5 py-1 rounded-lg bg-[#1B4D3E] text-white text-[10px] font-bold hover:bg-[#153e32] cursor-pointer disabled:opacity-50"
            >
              Simpan
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Cari nama santri, NIS, atau kelas..."
              value={santriSearch}
              onChange={(e) => setSantriSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl text-[#172033] focus:outline-none focus:border-[#1B4D3E]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[
              { key: "ALL", label: `Semua (${santriRows.length})` },
              { key: "LOCKED", label: `Terkunci (${lockedCount})` },
              { key: "FREQUENT", label: `Sering Izin (${frequentCount})` }
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSantriFilter(tab.key as "ALL" | "LOCKED" | "FREQUENT")}
                className={`px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  santriFilter === tab.key
                    ? "bg-[#1B4D3E] text-white shadow-2xs"
                    : "bg-[#F8FAFC] text-[#64748B] border border-[#CBD5E1] hover:text-[#172033]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {filteredSantriRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-2xl border border-[#E2EBF4]">
              Tidak ada santri yang sesuai filter
            </div>
          ) : (
            filteredSantriRows.map(({ santri, lockInfo, count, isFrequent }) => {
              const isEditingThis = lockingSantriId === santri.id;
              const isSavingThis = savingSantriId === santri.id;

              return (
                <div
                  key={santri.id}
                  className={`p-3 rounded-2xl border transition-all space-y-2.5 ${
                    lockInfo.locked
                      ? "bg-rose-50/70 border-rose-200"
                      : isFrequent
                      ? "bg-amber-50/50 border-amber-200"
                      : "bg-[#F8FAFC] border-[#E2EBF4]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        initials={santri.avatar || santri.name.substring(0, 2).toUpperCase()}
                        size="md"
                        variant={santri.gender === "Putra" ? "primary" : "gold"}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-[#172033] truncate">
                            {santri.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                              santri.gender === "Putra"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-pink-100 text-pink-800"
                            }`}
                          >
                            {santri.gender === "Putra" ? "L" : "P"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isFrequent
                                ? "bg-amber-100 text-amber-800 border border-amber-300"
                                : "bg-white text-[#64748B] border border-[#E2EBF4]"
                            }`}
                          >
                            {count}x Izin {isFrequent ? "• Sering Izin" : ""}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#64748B] font-mono">
                          Kelas {santri.class} • NIS {santri.nis}
                        </p>
                        {lockInfo.locked && (
                          <p className="text-[11px] font-bold text-rose-700 mt-0.5">
                            Dikunci s/d {formatLockDateTimeID(lockInfo.until)} • {lockInfo.reason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {lockInfo.locked ? (
                        <button
                          type="button"
                          disabled={isSavingThis}
                          onClick={() => handleUnlockSantri(santri.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>{isSavingThis ? "Memproses..." : "Buka Kunci"}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            isEditingThis
                              ? setLockingSantriId(null)
                              : openLockFormForSantri(
                                  santri.id,
                                  isFrequent
                                    ? `Sering izin (${count}x) — Pembinaan hingga semester berikutnya`
                                    : "Pelanggaran disiplin — Izin ditangguhkan"
                                )
                          }
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>{isEditingThis ? "Tutup" : "Kunci Izin"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditingThis && (
                    <div className="p-3 rounded-xl bg-white border border-rose-200 space-y-2.5 animate-in fade-in duration-150">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold text-[#64748B]">Buka Otomatis:</span>
                        <button
                          type="button"
                          onClick={() => setLockUntilDate(nextSemesterPreview)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                            lockUntilDate === nextSemesterPreview
                              ? "bg-[#1B4D3E] text-white border-[#1B4D3E]"
                              : "bg-[#FAF7EE] text-[#854D0E] border-[#C5A059]/40"
                          }`}
                        >
                          Semester Berikutnya ({formatLockDateTimeID(nextSemesterPreview)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setLockUntilDate(getAddMonthsDate(1))}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#F8FAFC] text-[#64748B] border border-[#CBD5E1] cursor-pointer"
                        >
                          1 Bulan
                        </button>
                        <button
                          type="button"
                          onClick={() => setLockUntilDate(getAddMonthsDate(3))}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#F8FAFC] text-[#64748B] border border-[#CBD5E1] cursor-pointer"
                        >
                          3 Bulan
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-[#172033] block mb-1">
                            Tanggal Terbuka Otomatis
                          </label>
                          <input
                            type="date"
                            value={lockUntilDate}
                            onChange={(e) => setLockUntilDate(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl font-bold text-[#172033]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-[#172033] block mb-1">
                            Alasan Penguncian
                          </label>
                          <input
                            type="text"
                            value={lockReasonText}
                            onChange={(e) => setLockReasonText(e.target.value)}
                            placeholder="Pelanggaran / sering izin..."
                            className="w-full px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl text-[#172033]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          {[
                            "Sering izin keluar pondok",
                            "Pelanggaran disiplin santri",
                            "Masa pembinaan hingga semester baru"
                          ].map((rChip) => (
                            <button
                              key={rChip}
                              type="button"
                              onClick={() => setLockReasonText(rChip)}
                              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F8FAFC] hover:bg-[#EEF2F6] text-[#475569] border border-[#E2EBF4] cursor-pointer"
                            >
                              {rChip}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => setLockingSantriId(null)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-[#CBD5E1] text-[#64748B] text-[11px] font-bold cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={isSavingThis || !lockUntilDate}
                            onClick={() => handleConfirmSantriLock(santri.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isSavingThis ? "Menyimpan..." : "Simpan Kunci"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
