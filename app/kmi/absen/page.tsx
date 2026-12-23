"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, CalendarOff, CheckCircle2, Search } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { KmiAbsensiStatus } from "@/lib/kmi-types";
import { getKmiDayLabel, getWibTodayDate } from "@/lib/kmi-utils";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { KmiAbsenMatriksTable, KmiAbsenSesiGrid } from "@/components/KmiAbsenViews";

const PAGE_SIZE = 50;

export default function KmiAbsenPage() {
  const {
    activeRole,
    currentUser,
    santriList,
    classList,
    kelasList,
    kmiAbsensiList,
    kmiJadwalList,
    kmiJurnalList,
    kmiHolidays,
    perizinanList,
    kesehatanList,
    settings,
    saveKmiAbsensiBatch,
  } = useMizan();

  const [selectedDate, setSelectedDate] = useState(getWibTodayDate);
  const [unitFilter, setUnitFilter] = useState<"ALL" | "Putra" | "Putri">("ALL");
  const [selectedClass, setSelectedClass] = useState("");
  const [mode, setMode] = useState<"sesi" | "matriks">("sesi");
  const [selectedJp, setSelectedJp] = useState(1);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [draftState, setDraftState] = useState<{ scope: string; map: Record<string, KmiAbsensiStatus> }>({ scope: "", map: {} });
  const [materiState, setMateriState] = useState<{ scope: string; text: string }>({ scope: "", text: "" });
  const [isSaving, setIsSaving] = useState(false);

  const effectiveUnit =
    activeRole === "GURU" &&
    (currentUser?.gender === "Putra" || currentUser?.gender === "Putri")
      ? currentUser.gender
      : unitFilter;

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    classList.forEach((c) => {
      if (effectiveUnit === "ALL" || c.gender === effectiveUnit) set.add(c.name);
    });
    santriList.forEach((s) => {
      if (effectiveUnit === "ALL" || s.gender === effectiveUnit) set.add(s.class);
    });
    if (set.size > 0) return Array.from(set).sort();
    return kelasList;
  }, [classList, santriList, kelasList, effectiveUnit]);

  const activeClass =
    availableClasses.length > 0 && selectedClass && availableClasses.includes(selectedClass)
      ? selectedClass
      : availableClasses[0] || "";

  const classGender = useMemo(() => {
    const cls = classList.find((c) => c.name === activeClass);
    if (cls?.gender) return cls.gender;
    const sample = santriList.find((s) => s.class === activeClass);
    if (sample?.gender) return sample.gender;
    if (effectiveUnit === "Putra" || effectiveUnit === "Putri") return effectiveUnit;
    return "Putra";
  }, [classList, santriList, activeClass, effectiveUnit]);

  const scopedJadwal = useMemo(() => {
    const activeSemester = settings?.activeSemester || "";
    const activeYear = settings?.kmiAcademicYear || "";
    return kmiJadwalList.filter((j) => {
      if (!j.isActive) return false;
      if (activeSemester && j.semester && j.semester !== activeSemester) return false;
      if (activeYear && j.academicYear && j.academicYear !== activeYear) return false;
      if (activeRole === "GURU") {
        const assigned = Boolean(j.guruId || j.guruName);
        if (assigned) {
          const matchId = Boolean(j.guruId && j.guruId === currentUser?.id);
          const matchName = Boolean(
            j.guruName &&
              (j.guruName.toLowerCase() === (currentUser?.name || "").toLowerCase() ||
                j.guruName.toLowerCase() === (currentUser?.username || "").toLowerCase())
          );
          if (!matchId && !matchName) return false;
        }
      }
      return true;
    });
  }, [kmiJadwalList, settings?.activeSemester, settings?.kmiAcademicYear, activeRole, currentUser]);

  const dayMeta = useMemo(
    () => getKmiDayLabel(selectedDate, classGender, kmiHolidays, scopedJadwal, activeClass),
    [selectedDate, classGender, kmiHolidays, scopedJadwal, activeClass]
  );

  const sessionSlots = useMemo(() => {
    const slotMap = new Map<number, (typeof dayMeta.sessions)[number]>();
    dayMeta.sessions.forEach((s) => {
      if (!slotMap.has(s.jpSlot)) slotMap.set(s.jpSlot, s);
    });
    return Array.from(slotMap.keys()).sort((a, b) => a - b);
  }, [dayMeta.sessions]);

  const activeJp = sessionSlots.includes(selectedJp) ? selectedJp : sessionSlots[0] || 1;
  const activeSession = dayMeta.sessions.find((s) => s.jpSlot === activeJp) || null;

  const draftScope = `${selectedDate}|${classGender}|${activeClass}`;
  const draftStatuses = draftState.scope === draftScope ? draftState.map : {};

  const existingJurnal = useMemo(
    () =>
      kmiJurnalList.find(
        (j) => j.date === selectedDate && j.class === activeClass && j.jpSlot === activeJp
      ) || null,
    [kmiJurnalList, selectedDate, activeClass, activeJp]
  );
  const materiScope = `${draftScope}|${activeJp}`;
  const materiValue = materiState.scope === materiScope ? materiState.text : existingJurnal?.materi || "";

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
    if (!activeSession) return;
    const next: Record<string, KmiAbsensiStatus> = { ...draftStatuses };
    classSantri.forEach((s) => {
      next[`${s.id}:${activeJp}`] = "Hadir";
    });
    setDraftState({ scope: draftScope, map: next });
  };

  const handleCopyPreviousJp = () => {
    const idx = sessionSlots.indexOf(activeJp);
    if (idx <= 0) return;
    const prevSlot = sessionSlots[idx - 1];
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
    if (!activeSession || dayMeta.expectedJp === 0) return;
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
        sessionSlots.forEach((slot) => {
          const st = getCellStatus(s.id, slot);
          if (st) {
            records.push({ santriId: s.id, jpSlot: slot, status: st });
          }
        });
      });
    }

    if (records.length === 0) return;
    setIsSaving(true);
    try {
      const res = await saveKmiAbsensiBatch({
        date: selectedDate,
        jpSlot: activeJp,
        class: activeClass,
        gender: classGender,
        mapelId: activeSession.mapelId,
        mapelName: activeSession.mapelName,
        jadwalId: activeSession.id,
        materi: materiValue,
        semester: settings?.activeSemester || "",
        academicYear: settings?.kmiAcademicYear || "",
        petugasId: currentUser?.id || "",
        petugasName: currentUser?.name || "KMI",
        records,
      });
      if (res.success) {
        setDraftState({ scope: "", map: {} });
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RoleShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Absensi Sesi KBM KMI Per Mata Pelajaran
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Sesi otomatis mengikuti jadwal KBM, kelas, jam pelajaran, dan guru pengampu.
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
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2.5 text-amber-800">
              <div className="flex items-center gap-2.5">
                <CalendarOff className="w-5 h-5 shrink-0" />
                <div className="text-xs font-bold">
                  {dayMeta.dayName}, {selectedDate}: {dayMeta.holidayNote || "Tidak ada jadwal KBM"} (0 JP). Input absensi dinonaktifkan.
                </div>
              </div>
              {(activeRole === "KMI" || activeRole === "SUPER_ADMIN") && (
                <Link
                  href="/kmi/kurikulum"
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-[11px] font-bold text-amber-800"
                >
                  Atur Jadwal
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F1F5F9] dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-[#1B4D3E] mr-1">
                    {dayMeta.dayName} ({dayMeta.expectedJp} JP):
                  </span>
                  {sessionSlots.map((slot) => {
                    const sesi = dayMeta.sessions.find((s) => s.jpSlot === slot);
                    return (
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
                        JP {slot}{sesi?.mapelName ? ` • ${sesi.mapelName}` : ""}
                      </button>
                    );
                  })}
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
                      {sessionSlots.indexOf(activeJp) > 0 && (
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
                    disabled={isSaving || !activeSession}
                    onClick={handleSave}
                    className="px-4 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isSaving ? "Menyimpan..." : "Simpan"}</span>
                  </button>
                </div>
              </div>

              {activeSession && (
                <div className="p-3 rounded-2xl bg-[#FAF7EE]/70 dark:bg-slate-800/50 border border-[#C5A059]/25 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#172033] dark:text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#A8833E]" />
                      JP {activeJp} • {activeSession.mapelName}
                      <span className="text-[#64748B] font-medium">({activeSession.class})</span>
                    </span>
                    <span className="text-[#64748B] font-medium">
                      Pengampu: {activeSession.guruName || "Belum ditentukan"}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={materiValue}
                    onChange={(e) => setMateriState({ scope: materiScope, text: e.target.value })}
                    placeholder="Jurnal materi / pokok bahasan yang diajarkan pada pertemuan ini..."
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 focus:outline-none focus:border-[#1B4D3E]"
                  />
                </div>
              )}
            </>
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
            slotsArray={sessionSlots}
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
