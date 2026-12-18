"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CalendarOff, CheckCircle2, Search } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { KmiAbsensiStatus } from "@/lib/kmi-types";
import { getKmiDayLabel, getWibTodayDate } from "@/lib/kmi-utils";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { KmiAbsenMatriksTable, KmiAbsenSesiGrid } from "@/components/KmiAbsenViews";

const PAGE_SIZE = 20;

export default function KmiAbsenPage() {
  const {
    activeRole,
    currentUser,
    santriList,
    kelasList,
    kmiAbsensiList,
    kmiHolidays,
    perizinanList,
    kesehatanList,
    saveKmiAbsensiBatch,
  } = useMizan();

  const [selectedDate, setSelectedDate] = useState(getWibTodayDate);
  const [unitFilter, setUnitFilter] = useState<"ALL" | "Putra" | "Putri">("Putra");
  const [selectedClass, setSelectedClass] = useState("");
  const [mode, setMode] = useState<"sesi" | "matriks">("sesi");
  const [selectedJp, setSelectedJp] = useState(1);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [draftState, setDraftState] = useState<{ scope: string; map: Record<string, KmiAbsensiStatus> }>({ scope: "", map: {} });
  const [isSaving, setIsSaving] = useState(false);

  const effectiveUnit =
    activeRole === "KMI" && (currentUser?.gender === "Putra" || currentUser?.gender === "Putri")
      ? currentUser.gender
      : unitFilter;

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    santriList.forEach((s) => {
      if (effectiveUnit === "ALL" || s.gender === effectiveUnit) {
        set.add(s.class);
      }
    });
    if (set.size > 0) return Array.from(set).sort();
    return kelasList;
  }, [santriList, kelasList, effectiveUnit]);

  const activeClass =
    availableClasses.length > 0 && selectedClass && availableClasses.includes(selectedClass)
      ? selectedClass
      : availableClasses[0] || "";

  const draftScope = `${selectedDate}|${effectiveUnit}|${activeClass}`;
  const draftStatuses = draftState.scope === draftScope ? draftState.map : {};

  const dayMeta = useMemo(
    () => getKmiDayLabel(selectedDate, effectiveUnit === "ALL" ? "Putra" : effectiveUnit, kmiHolidays),
    [selectedDate, effectiveUnit, kmiHolidays]
  );

  const activeJp = dayMeta.expectedJp > 0 && selectedJp > dayMeta.expectedJp ? 1 : selectedJp;

  const classSantri = useMemo(() => {
    const q = search.trim().toLowerCase();
    return santriList.filter((s) => {
      if (effectiveUnit !== "ALL" && s.gender !== effectiveUnit) return false;
      if (activeClass && s.class !== activeClass) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.nis.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [santriList, effectiveUnit, activeClass, search]);

  const totalPages = Math.max(1, Math.ceil(classSantri.length / PAGE_SIZE));
  const pagedSantri = useMemo(
    () => classSantri.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [classSantri, page]
  );

  const existingSlotMap = useMemo(() => {
    const map: Record<string, KmiAbsensiStatus> = {};
    for (const r of kmiAbsensiList) {
      if (r.date === selectedDate) {
        map[`${r.santriId}:${r.jpSlot}`] = r.status;
      }
    }
    return map;
  }, [kmiAbsensiList, selectedDate]);

  const getCellStatus = (santriId: string, jpSlot: number): KmiAbsensiStatus | undefined => {
    const key = `${santriId}:${jpSlot}`;
    return draftStatuses[key] ?? existingSlotMap[key];
  };

  const setCellStatus = (santriId: string, jpSlot: number, status: KmiAbsensiStatus) => {
    setDraftState((prev) => {
      const base = prev.scope === draftScope ? prev.map : {};
      return { scope: draftScope, map: { ...base, [`${santriId}:${jpSlot}`]: status } };
    });
  };

  const handleMarkAllHadir = () => {
    if (dayMeta.expectedJp === 0) return;
    const next: Record<string, KmiAbsensiStatus> = { ...draftStatuses };
    classSantri.forEach((s) => {
      next[`${s.id}:${activeJp}`] = "Hadir";
    });
    setDraftState({ scope: draftScope, map: next });
  };

  const handleCopyPreviousJp = () => {
    if (activeJp <= 1 || dayMeta.expectedJp === 0) return;
    const prevSlot = activeJp - 1;
    const next: Record<string, KmiAbsensiStatus> = { ...draftStatuses };
    classSantri.forEach((s) => {
      const prevVal = getCellStatus(s.id, prevSlot);
      if (prevVal) {
        next[`${s.id}:${activeJp}`] = prevVal;
      }
    });
    setDraftState({ scope: draftScope, map: next });
  };

  const handleSave = async () => {
    if (dayMeta.expectedJp === 0) return;
    const records: Array<{ santriId: string; jpSlot: number; status: string }> = [];

    if (mode === "sesi") {
      classSantri.forEach((s) => {
        const st = getCellStatus(s.id, activeJp);
        if (st) {
          records.push({ santriId: s.id, jpSlot: activeJp, status: st });
        }
      });
    } else {
      classSantri.forEach((s) => {
        for (let slot = 1; slot <= dayMeta.expectedJp; slot++) {
          const st = getCellStatus(s.id, slot);
          if (st) {
            records.push({ santriId: s.id, jpSlot: slot, status: st });
          }
        }
      });
    }

    if (records.length === 0) return;
    setIsSaving(true);
    try {
      await saveKmiAbsensiBatch({
        date: selectedDate,
        jpSlot: mode === "sesi" ? activeJp : 1,
        class: activeClass,
        gender: effectiveUnit === "ALL" ? classSantri[0]?.gender || "Putra" : effectiveUnit,
        petugasId: currentUser?.id || "",
        petugasName: currentUser?.name || "KMI",
        records,
      });
      setDraftState({ scope: "", map: {} });
    } finally {
      setIsSaving(false);
    }
  };

  const slotsArray = Array.from({ length: dayMeta.expectedJp }, (_, idx) => idx + 1);

  return (
    <RoleShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Absensi Sekolah KMI Per Jam Pelajaran
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Sabtu-Rabu: 6 JP | Kamis: 4 JP | Jumat: Libur. Badge Pengasuhan/Poskestren hanya informasi.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode("sesi")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                mode === "sesi"
                  ? "bg-[#1B4D3E] text-white"
                  : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              Sesi
            </button>
            <button
              type="button"
              onClick={() => setMode("matriks")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                mode === "matriks"
                  ? "bg-[#1B4D3E] text-white"
                  : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
              }`}
            >
              Matriks
            </button>
          </div>
        </div>

        <Card className="p-3.5 sm:p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tanggal</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            {activeRole === "SUPER_ADMIN" && (
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1">Unit</label>
                <select
                  value={unitFilter}
                  onChange={(e) => {
                    setUnitFilter(e.target.value as "ALL" | "Putra" | "Putri");
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="Putra">Unit Putra</option>
                  <option value="Putri">Unit Putri</option>
                  <option value="ALL">Semua Unit</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kelas</label>
              <select
                value={activeClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              >
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Cari Santri</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Nama atau NIS..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                />
              </div>
            </div>
          </div>

          {dayMeta.expectedJp === 0 ? (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-amber-800">
              <CalendarOff className="w-5 h-5 shrink-0" />
              <div className="text-xs font-bold">
                {dayMeta.dayName}, {selectedDate}: {dayMeta.holidayNote || "Hari Libur KMI"} (0 JP Wajib). Input absensi dinonaktifkan.
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F1F5F9] dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[#1B4D3E] mr-1">
                  {dayMeta.dayName} ({dayMeta.expectedJp} JP):
                </span>
                {mode === "sesi" &&
                  slotsArray.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedJp(slot)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        activeJp === slot
                          ? "bg-[#1B4D3E] text-white"
                          : "bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300"
                      }`}
                    >
                      JP {slot}
                    </button>
                  ))}
              </div>

              <div className="flex items-center gap-2">
                {mode === "sesi" && (
                  <>
                    <button
                      type="button"
                      onClick={handleMarkAllHadir}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      Hadir
                    </button>
                    {activeJp > 1 && (
                      <button
                        type="button"
                        onClick={handleCopyPreviousJp}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF7EE] text-[#A8833E] border border-[#C5A059]/30 text-xs font-bold cursor-pointer"
                      >
                        Salin
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
              </div>
            </div>
          )}
        </Card>

        {dayMeta.expectedJp > 0 && mode === "sesi" && (
          <KmiAbsenSesiGrid
            santriList={pagedSantri}
            selectedDate={selectedDate}
            selectedJp={activeJp}
            perizinanList={perizinanList}
            kesehatanList={kesehatanList}
            getCellStatus={getCellStatus}
            setCellStatus={setCellStatus}
          />
        )}

        {dayMeta.expectedJp > 0 && mode === "matriks" && (
          <KmiAbsenMatriksTable
            santriList={pagedSantri}
            selectedDate={selectedDate}
            slotsArray={slotsArray}
            perizinanList={perizinanList}
            kesehatanList={kesehatanList}
            getCellStatus={getCellStatus}
            setCellStatus={setCellStatus}
          />
        )}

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
