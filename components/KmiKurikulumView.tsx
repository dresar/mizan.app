"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { KmiJadwalRecord, KmiMapelRecord } from "@/lib/kmi-types";
import { Card } from "@/components/ui/Card";

const DAY_NAMES = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function KmiKurikulumView() {
  const {
    activeRole,
    classList,
    santriList,
    kelasList,
    userList,
    kmiMapelList,
    kmiJadwalList,
    settings,
    addKmiMapel,
    updateKmiMapelItem,
    deleteKmiMapelItem,
    addKmiJadwal,
    updateKmiJadwalItem,
    deleteKmiJadwalItem,
  } = useMizan();

  const lockedGender: string = "";

  const [tab, setTab] = useState<"mapel" | "jadwal">("mapel");

  const [showMapelForm, setShowMapelForm] = useState(false);
  const [editingMapelId, setEditingMapelId] = useState<string | null>(null);
  const [mapelCode, setMapelCode] = useState("");
  const [mapelName, setMapelName] = useState("");
  const [mapelKelompok, setMapelKelompok] = useState("Kitab");
  const [mapelTingkat, setMapelTingkat] = useState("Semua");
  const [mapelGender, setMapelGender] = useState<"Semua" | "Putra" | "Putri">(
    lockedGender === "Putri" ? "Putri" : lockedGender === "Putra" ? "Putra" : "Semua"
  );
  const [mapelActive, setMapelActive] = useState(true);
  const [mapelFilterKelompok, setMapelFilterKelompok] = useState("ALL");

  const [showJadwalForm, setShowJadwalForm] = useState(false);
  const [editingJadwalId, setEditingJadwalId] = useState<string | null>(null);
  const [jadwalDay, setJadwalDay] = useState(1);
  const [jadwalSlot, setJadwalSlot] = useState("1");
  const [jadwalClass, setJadwalClass] = useState("");
  const [jadwalMapelId, setJadwalMapelId] = useState("");
  const [jadwalGuruId, setJadwalGuruId] = useState("");
  const [jadwalActive, setJadwalActive] = useState(true);
  const [jadwalClassFilter, setJadwalClassFilter] = useState("ALL");
  const [isSavingMapel, setIsSavingMapel] = useState(false);
  const [isSavingJadwal, setIsSavingJadwal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const classOptions = useMemo(() => {
    const fromClassList = classList
      .filter((c) => !lockedGender || c.gender === lockedGender)
      .map((c) => ({ name: c.name, gender: c.gender }));
    if (fromClassList.length > 0) return fromClassList;
    const names = Array.from(new Set([...kelasList, ...santriList.map((s) => s.class)].filter(Boolean))).sort();
    return names
      .filter((name) => {
        if (!lockedGender) return true;
        const sample = santriList.find((s) => s.class === name);
        return !sample || sample.gender === lockedGender;
      })
      .map((name) => ({
        name,
        gender: santriList.find((s) => s.class === name)?.gender || lockedGender || "Putra",
      }));
  }, [classList, kelasList, santriList, lockedGender]);

  const tingkatOptions = useMemo(() => {
    const levels = new Set<string>();
    classOptions.forEach((c) => {
      const m = c.name.match(/^\d+/);
      if (m) levels.add(m[0]);
    });
    return ["Semua", ...Array.from(levels).sort()];
  }, [classOptions]);

  const activeClass = classOptions.find((c) => c.name === jadwalClass) || classOptions[0];
  const selectedClassGender = activeClass?.gender || lockedGender || "Putra";

  const mapelForJadwal = useMemo(
    () =>
      kmiMapelList.filter(
        (m) =>
          m.isActive &&
          (!m.gender || m.gender === "Semua" || m.gender === selectedClassGender) &&
          (!m.tingkat || m.tingkat === "Semua" || m.tingkat === (activeClass?.name.match(/^\d+/)?.[0] || ""))
      ),
    [kmiMapelList, selectedClassGender, activeClass]
  );

  const guruOptions = useMemo(
    () =>
      userList.filter(
        (u) =>
          (u.role === "GURU" || u.role === "KMI" || u.role === "PENGASUHAN") &&
          u.isActive !== false &&
          (!u.gender || u.gender === selectedClassGender)
      ),
    [userList, selectedClassGender]
  );

  const filteredMapel = useMemo(
    () =>
      kmiMapelList.filter((m) => {
        if (mapelFilterKelompok !== "ALL" && m.kelompok !== mapelFilterKelompok) return false;
        if (lockedGender && m.gender !== "Semua" && m.gender !== lockedGender) return false;
        return true;
      }),
    [kmiMapelList, mapelFilterKelompok, lockedGender]
  );

  const filteredJadwal = useMemo(
    () =>
      kmiJadwalList
        .filter((j) => !lockedGender || j.gender === "Semua" || j.gender === lockedGender)
        .filter((j) => jadwalClassFilter === "ALL" || j.class === jadwalClassFilter)
        .slice()
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.jpSlot - b.jpSlot || a.class.localeCompare(b.class)),
    [kmiJadwalList, lockedGender, jadwalClassFilter]
  );

  const resetMapelForm = () => {
    setEditingMapelId(null);
    setMapelCode("");
    setMapelName("");
    setMapelKelompok("Kitab");
    setMapelTingkat("Semua");
    setMapelGender(lockedGender === "Putri" ? "Putri" : lockedGender === "Putra" ? "Putra" : "Semua");
    setMapelActive(true);
    setShowMapelForm(false);
  };

  const handleEditMapel = (m: KmiMapelRecord) => {
    setEditingMapelId(m.id);
    setMapelCode(m.code);
    setMapelName(m.name);
    setMapelKelompok(m.kelompok || "Kitab");
    setMapelTingkat(m.tingkat || "Semua");
    setMapelGender(
      lockedGender === "Putri" ? "Putri" : lockedGender === "Putra" ? "Putra" : ((m.gender as "Semua" | "Putra" | "Putri") || "Semua")
    );
    setMapelActive(m.isActive);
    setShowMapelForm(true);
  };

  const handleSaveMapel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingMapel) return;
    setIsSavingMapel(true);
    try {
      const payload = {
        code: mapelCode.trim().toUpperCase(),
        name: mapelName.trim(),
        kelompok: mapelKelompok,
        tingkat: mapelTingkat,
        gender: lockedGender || mapelGender,
        isActive: mapelActive,
      };
      const res = editingMapelId
        ? await updateKmiMapelItem({ id: editingMapelId, ...payload })
        : await addKmiMapel(payload);
      if (res.success) resetMapelForm();
    } finally {
      setIsSavingMapel(false);
    }
  };

  const resetJadwalForm = () => {
    setEditingJadwalId(null);
    setJadwalDay(1);
    setJadwalSlot("1");
    setJadwalClass(classOptions[0]?.name || "");
    setJadwalMapelId("");
    setJadwalGuruId("");
    setJadwalActive(true);
    setShowJadwalForm(false);
  };

  const handleEditJadwal = (j: KmiJadwalRecord) => {
    setEditingJadwalId(j.id);
    setJadwalDay(j.dayOfWeek);
    setJadwalSlot(String(j.jpSlot));
    setJadwalClass(j.class);
    setJadwalMapelId(j.mapelId);
    setJadwalGuruId(j.guruId || "");
    setJadwalActive(j.isActive);
    setShowJadwalForm(true);
  };

  const handleSaveJadwal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingJadwal) return;
    const slotNum = Number(jadwalSlot);
    const effectiveClass = jadwalClass || classOptions[0]?.name || "";
    if (!effectiveClass || !jadwalMapelId || !Number.isFinite(slotNum) || slotNum <= 0) return;
    const mapel = kmiMapelList.find((m) => m.id === jadwalMapelId);
    if (!mapel) return;
    setIsSavingJadwal(true);
    try {
      const guru = userList.find((u) => u.id === jadwalGuruId);
      const matchedCls = classOptions.find((c) => c.name === effectiveClass);
      const payload = {
        dayOfWeek: jadwalDay,
        jpSlot: slotNum,
        class: effectiveClass,
        gender: lockedGender || matchedCls?.gender || selectedClassGender,
        mapelId: mapel.id,
        mapelName: mapel.name,
        guruId: guru?.id || "",
        guruName: guru?.name || "",
        academicYear: settings?.kmiAcademicYear || "",
        semester: settings?.activeSemester || "",
        isActive: jadwalActive,
      };
      const res = editingJadwalId
        ? await updateKmiJadwalItem({ id: editingJadwalId, ...payload })
        : await addKmiJadwal(payload);
      if (res.success) resetJadwalForm();
    } finally {
      setIsSavingJadwal(false);
    }
  };

  const handleDeleteMapel = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await deleteKmiMapelItem(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteJadwal = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await deleteKmiJadwalItem(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
            Kurikulum KMI — Mata Pelajaran & Jadwal KBM
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Kulliyyatul Mu&apos;allimin Al-Islamiyyah (Putra) / Kulliyyatul Mu&apos;allimat Al-Islamiyyah (Putri) • Tahun Ajaran {settings?.kmiAcademicYear || "-"} • {settings?.activeSemester || "-"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("mapel")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "mapel"
                ? "bg-[#1B4D3E] text-white"
                : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 inline mr-1" />
            Mata Pelajaran
          </button>
          <button
            type="button"
            onClick={() => setTab("jadwal")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "jadwal"
                ? "bg-[#1B4D3E] text-white"
                : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 inline mr-1" />
            Jadwal KBM
          </button>
        </div>
      </div>

      {tab === "mapel" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={mapelFilterKelompok}
                onChange={(e) => setMapelFilterKelompok(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
              >
                <option value="ALL">Semua Kelompok</option>
                <option value="Kitab">Kitab</option>
                <option value="Agama">Agama</option>
                <option value="Umum">Umum</option>
              </select>
              <span className="text-[11px] font-bold text-[#64748B]">
                {filteredMapel.length} Mapel
              </span>
            </div>
            <button
              type="button"
              onClick={() => (showMapelForm ? resetMapelForm() : setShowMapelForm(true))}
              className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showMapelForm ? "Tutup" : "Tambah Mapel"}</span>
            </button>
          </div>

          {showMapelForm && (
            <Card className="p-4 space-y-3 border border-[#1B4D3E]/25">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B4D3E]">
                <BookOpen className="w-4 h-4" />
                <span>{editingMapelId ? "Ubah Mapel KMI" : "Tambah Mapel KMI"}</span>
              </div>
              <form onSubmit={handleSaveMapel} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kode Mapel</label>
                  <input
                    type="text"
                    required
                    value={mapelCode}
                    onChange={(e) => setMapelCode(e.target.value)}
                    placeholder="Contoh: FIQIH"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Nama Mapel</label>
                  <input
                    type="text"
                    required
                    value={mapelName}
                    onChange={(e) => setMapelName(e.target.value)}
                    placeholder="Contoh: Fiqih"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kelompok</label>
                  <select
                    value={mapelKelompok}
                    onChange={(e) => setMapelKelompok(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    <option value="Kitab">Kitab</option>
                    <option value="Agama">Agama</option>
                    <option value="Umum">Umum</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tingkat</label>
                  <select
                    value={mapelTingkat}
                    onChange={(e) => setMapelTingkat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    {tingkatOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Unit</label>
                  <select
                    value={lockedGender || mapelGender}
                    disabled={Boolean(lockedGender)}
                    onChange={(e) => setMapelGender(e.target.value as "Semua" | "Putra" | "Putri")}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 disabled:opacity-70"
                  >
                    <option value="Semua">Semua</option>
                    <option value="Putra">Putra</option>
                    <option value="Putri">Putri</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-200 pt-5">
                  <input
                    type="checkbox"
                    checked={mapelActive}
                    onChange={(e) => setMapelActive(e.target.checked)}
                    className="h-4 w-4 rounded border-[#C5A059]"
                  />
                  Mapel Aktif
                </label>
                <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSavingMapel}
                    onClick={resetMapelForm}
                    className="px-4 py-2 rounded-xl border border-[#E2EBF4] text-xs font-bold text-[#64748B] cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingMapel}
                    className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingMapel ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </Card>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {filteredMapel.map((m) => (
              <Card key={m.id} className="p-3.5 flex flex-col justify-between gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1B4D3E]/10 text-[#1B4D3E]">
                      {m.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        m.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-500 border-slate-200"
                      }`}
                    >
                      {m.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#172033] dark:text-slate-100">{m.name}</p>
                  <div className="flex flex-wrap gap-1 text-[10px] font-bold text-[#64748B]">
                    <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-slate-800">{m.kelompok}</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-slate-800">Tingkat {m.tingkat}</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-slate-800">{m.gender}</span>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleEditMapel(m)}
                    className="px-2.5 py-1 rounded-lg border border-[#E2EBF4] text-[11px] font-bold text-[#172033] dark:text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Ubah</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => handleDeleteMapel(m.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{busyId === m.id ? "..." : "Hapus"}</span>
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={jadwalClassFilter}
                onChange={(e) => setJadwalClassFilter(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
              >
                <option value="ALL">Semua Kelas</option>
                {classOptions.map((c) => (
                  <option key={c.name} value={c.name}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>
              <span className="text-[11px] font-bold text-[#64748B]">
                {filteredJadwal.length} Sesi Jadwal
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showJadwalForm) resetJadwalForm();
                else {
                  setJadwalClass(classOptions[0]?.name || "");
                  setShowJadwalForm(true);
                }
              }}
              className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showJadwalForm ? "Tutup" : "Tambah Jadwal"}</span>
            </button>
          </div>

          {showJadwalForm && (
            <Card className="p-4 space-y-3 border border-[#1B4D3E]/25">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B4D3E]">
                <CalendarClock className="w-4 h-4" />
                <span>{editingJadwalId ? "Ubah Jadwal KBM" : "Tambah Jadwal KBM"}</span>
              </div>
              <form onSubmit={handleSaveJadwal} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Hari</label>
                  <select
                    value={jadwalDay}
                    onChange={(e) => setJadwalDay(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    {DAY_NAMES.map((d, idx) => (
                      <option key={d} value={idx}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Jam Ke (JP)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={jadwalSlot}
                    onChange={(e) => setJadwalSlot(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kelas</label>
                  <select
                    value={jadwalClass || classOptions[0]?.name || ""}
                    onChange={(e) => {
                      setJadwalClass(e.target.value);
                      setJadwalMapelId("");
                      setJadwalGuruId("");
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    {classOptions.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.gender})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Mata Pelajaran</label>
                  <select
                    required
                    value={jadwalMapelId}
                    onChange={(e) => setJadwalMapelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    <option value="">-- Pilih Mapel --</option>
                    {mapelForJadwal.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} • {m.name} ({m.kelompok})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Guru Pengampu</label>
                  <select
                    value={jadwalGuruId}
                    onChange={(e) => setJadwalGuruId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    <option value="">-- Belum Ditentukan --</option>
                    {guruOptions.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.gender || "-"})
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-200 pt-5">
                  <input
                    type="checkbox"
                    checked={jadwalActive}
                    onChange={(e) => setJadwalActive(e.target.checked)}
                    className="h-4 w-4 rounded border-[#C5A059]"
                  />
                  Sesi Aktif
                </label>
                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSavingJadwal}
                    onClick={resetJadwalForm}
                    className="px-4 py-2 rounded-xl border border-[#E2EBF4] text-xs font-bold text-[#64748B] cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingJadwal}
                    className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingJadwal ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </Card>
          )}

          <Card className="p-3 sm:p-4 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E2EBF4] dark:border-slate-800 text-left text-[11px] text-[#64748B] uppercase">
                  <th className="py-2 pr-3">Hari</th>
                  <th className="py-2 px-2">JP</th>
                  <th className="py-2 px-2">Kelas</th>
                  <th className="py-2 px-2">Mapel</th>
                  <th className="py-2 px-2">Guru Pengampu</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 pl-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {filteredJadwal.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2.5 pr-3 font-bold text-[#172033] dark:text-slate-100 whitespace-nowrap">
                      {DAY_NAMES[j.dayOfWeek] || `Hari ${j.dayOfWeek}`}
                    </td>
                    <td className="py-2.5 px-2 font-mono font-bold">JP {j.jpSlot}</td>
                    <td className="py-2.5 px-2 font-bold">{j.class}</td>
                    <td className="py-2.5 px-2">
                      <div className="font-bold text-[#172033] dark:text-slate-100">{j.mapelName}</div>
                      <div className="text-[10px] text-[#64748B]">{j.semester || "-"} • {j.academicYear || "-"}</div>
                    </td>
                    <td className="py-2.5 px-2 text-[#475569] dark:text-slate-300">
                      {j.guruName || <span className="text-[#94A3B8]">Belum ditentukan</span>}
                    </td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          j.isActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-500 border-slate-200"
                        }`}
                      >
                        {j.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === j.id}
                          onClick={() => handleEditJadwal(j)}
                          className="px-2.5 py-1 rounded-lg border border-[#E2EBF4] text-[11px] font-bold text-[#172033] dark:text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Pencil className="w-3 h-3" />
                          Ubah
                        </button>
                        <button
                          type="button"
                          disabled={busyId === j.id}
                          onClick={() => handleDeleteJadwal(j.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          {busyId === j.id ? "..." : "Hapus"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredJadwal.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-[#94A3B8]">
                      Belum ada jadwal KBM. Tambahkan jadwal agar sesi absensi otomatis terbuka.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
