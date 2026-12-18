"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  CalendarDays,
  Check,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { Santri } from "@/lib/mock-data";
import type { KmiPenilaianType, KmiTingkat } from "@/lib/kmi-types";
import { formatKmiScore3, getWibTodayDate } from "@/lib/kmi-utils";
import { uploadKmiProofFile } from "@/lib/kmi-api";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function SantriAvatar({ santri, size = "md" }: { santri: Santri; size?: "sm" | "md" }) {
  const sizeClass = size === "sm" ? "w-8 h-8 text-[10px]" : "w-11 h-11 text-xs";
  return (
    <span
      className={`${sizeClass} shrink-0 rounded-full flex items-center justify-center font-black ${
        santri.gender === "Putra"
          ? "bg-[#E8F1FA] text-[#1B4D3E]"
          : "bg-[#FDF2F8] text-[#9D174D]"
      }`}
    >
      {getInitials(santri.name)}
    </span>
  );
}

export default function KmiPenilaianPage() {
  const {
    activeRole,
    currentUser,
    santriList,
    kmiCategories,
    kmiPenilaianList,
    kmiMapelList,
    kmiJadwalList,
    settings,
    addKmiPenilaian,
    deleteKmiPenilaianItem,
    showToast,
  } = useMizan();

  const effectiveUnit =
    activeRole === "GURU" &&
    (currentUser?.gender === "Putra" || currentUser?.gender === "Putri")
      ? currentUser.gender
      : "ALL";

  const scopedSantri = useMemo(
    () => (effectiveUnit === "ALL" ? santriList : santriList.filter((s) => s.gender === effectiveUnit)),
    [santriList, effectiveUnit]
  );

  const [santriId, setSantriId] = useState("");
  const [pType, setPType] = useState<KmiPenilaianType>("PELANGGARAN");
  const [selectedCatId, setSelectedCatId] = useState("");
  const [category, setCategory] = useState("Akademik KMI");
  const [indicatorText, setIndicatorText] = useState("");
  const [tingkat, setTingkat] = useState<KmiTingkat>("Ringan");
  const [score, setScore] = useState("-0.050");
  const [date, setDate] = useState(getWibTodayDate);
  const [mapelId, setMapelId] = useState("");
  const [jpRange, setJpRange] = useState("");
  const [location, setLocation] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [notes, setNotes] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofFileName, setProofFileName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [santriOpen, setSantriOpen] = useState(false);
  const [santriSearch, setSantriSearch] = useState("");

  const pickerRef = useRef<HTMLDivElement>(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | KmiPenilaianType>("ALL");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setSantriOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const matchingCategories = useMemo(
    () => kmiCategories.filter((c) => c.type === pType),
    [kmiCategories, pType]
  );

  const selectedSantri = useMemo(
    () => scopedSantri.find((s) => s.id === santriId) || null,
    [scopedSantri, santriId]
  );

  const santriResults = useMemo(() => {
    const q = santriSearch.trim().toLowerCase();
    if (!q) return scopedSantri;
    return scopedSantri.filter((s) =>
      `${s.name} ${s.nis} ${s.class} ${s.asrama || ""}`.toLowerCase().includes(q)
    );
  }, [scopedSantri, santriSearch]);

  const mapelOptions = useMemo(() => {
    const base = !selectedSantri
      ? kmiMapelList.filter((m) => m.isActive)
      : kmiMapelList.filter((m) => {
          const level = selectedSantri.class.match(/^\d+/)?.[0] || "";
          return (
            m.isActive &&
            (!m.gender || m.gender === "Semua" || m.gender === selectedSantri.gender) &&
            (!m.tingkat || m.tingkat === "Semua" || m.tingkat === level)
          );
        });
    if (activeRole !== "GURU" || !selectedSantri) return base;
    const taught = new Set(
      kmiJadwalList
        .filter((j) => {
          if (!j.isActive) return false;
          if (j.class && selectedSantri.class && j.class.toLowerCase() !== selectedSantri.class.toLowerCase()) return false;
          const assigned = Boolean(j.guruId || j.guruName);
          if (!assigned) return true;
          const matchId = Boolean(j.guruId && j.guruId === currentUser?.id);
          const matchName = Boolean(
            j.guruName &&
              (j.guruName.toLowerCase() === (currentUser?.name || "").toLowerCase() ||
                j.guruName.toLowerCase() === (currentUser?.username || "").toLowerCase())
          );
          return matchId || matchName;
        })
        .map((j) => j.mapelId)
    );
    return base.filter((m) => taught.has(m.id));
  }, [kmiMapelList, selectedSantri, activeRole, kmiJadwalList, currentUser]);

  const activeMapelId = mapelOptions.some((m) => m.id === mapelId) ? mapelId : "";
  const activeMapel = mapelOptions.find((m) => m.id === activeMapelId) || null;

  const applyCategoryPreset = (catId: string) => {
    setSelectedCatId(catId);
    const found = kmiCategories.find((c) => c.id === catId);
    if (!found) return;
    setCategory(found.category);
    setIndicatorText(found.indicatorText);
    setTingkat(found.tingkat);
    setScore(formatKmiScore3(found.defaultScore));
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await uploadKmiProofFile(file);
      if (res.success && res.url) {
        setProofUrl(res.url);
        setProofFileName(res.fileName || file.name);
        showToast("Bukti berhasil diunggah", "success");
      } else {
        showToast(res.message || "Gagal unggah bukti", "error");
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri || !indicatorText.trim()) return;
    setIsSaving(true);
    try {
      const res = await addKmiPenilaian({
        santriId: selectedSantri.id,
        petugasId: currentUser?.id || "",
        petugasName: currentUser?.name || "KMI",
        type: pType,
        category: category.trim() || "Akademik KMI",
        indicatorText: indicatorText.trim(),
        tingkat,
        score: parseFloat(score) || 0,
        date,
        mapelId: activeMapel?.id || "",
        mapelName: activeMapel?.name || "",
        jpRange: jpRange.trim(),
        location: location.trim(),
        followUp: followUp.trim(),
        notes: notes.trim(),
        proofUrl,
        proofFileName,
        semester: settings?.activeSemester || "",
        academicYear: settings?.kmiAcademicYear || "",
      });
      if (res.success) {
        setIndicatorText("");
        setNotes("");
        setJpRange("");
        setLocation("");
        setFollowUp("");
        setMapelId("");
        setProofUrl("");
        setProofFileName("");
        setSelectedCatId("");
        setCategory("Akademik KMI");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kmiPenilaianList.filter((item) => {
      if (effectiveUnit !== "ALL" && item.gender !== effectiveUnit) return false;
      if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.santriName.toLowerCase().includes(q) ||
        item.indicatorText.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [kmiPenilaianList, effectiveUnit, typeFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const pagedList = useMemo(
    () => filteredList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredList, page]
  );

  const isPrestasi = pType === "PRESTASI";

  return (
    <RoleShell>
      <div className="space-y-4 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              Penilaian Akademik KMI
            </h1>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Catat prestasi atau pelanggaran murid KMI. Cukup pilih santri, isi keterangan, lalu simpan.
            </p>
          </div>
          <span className="self-start px-3 py-1.5 rounded-full bg-[#FAF7EE] border border-[#C5A059]/30 text-[10px] font-bold text-[#A8833E]">
            {filteredList.length} catatan
          </span>
        </div>

        {activeRole === "GURU" && (
          <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
            Guru pengampu dapat mencatat penilaian baik (prestasi) maupun buruk (pelanggaran) murid KMI.
            Absensi KBM tetap dikelola staff KMI.
          </div>
        )}

        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#1B4D3E]/10 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4 text-[#1B4D3E] dark:text-emerald-300" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#172033] dark:text-slate-100">Catat Penilaian</h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">Form singkat — detail tambahan opsional.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div ref={pickerRef} className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-[#64748B]">Santri *</label>
                <span className="text-[10px] text-[#94A3B8]">{scopedSantri.length} santri</span>
              </div>
              <button
                type="button"
                onClick={() => setSantriOpen((open) => !open)}
                aria-expanded={santriOpen}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border text-left cursor-pointer transition-colors ${
                  santriOpen
                    ? "border-[#1B4D3E] ring-2 ring-[#1B4D3E]/10"
                    : "border-[#E2EBF4] dark:border-slate-700 hover:border-[#1B4D3E]/40"
                }`}
              >
                {selectedSantri ? (
                  <>
                    <SantriAvatar santri={selectedSantri} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-[#172033] dark:text-slate-100 truncate">
                        {selectedSantri.name}
                      </span>
                      <span className="block text-[10px] text-[#64748B] truncate">
                        Kelas {selectedSantri.class} • NIS {selectedSantri.nis}
                        {selectedSantri.asrama ? ` • ${selectedSantri.asrama}` : ""}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="w-11 h-11 shrink-0 rounded-full bg-[#F8FAFC] dark:bg-slate-800 flex items-center justify-center">
                      <Search className="w-4 h-4 text-[#94A3B8]" />
                    </span>
                    <span className="flex-1 text-xs font-semibold text-[#94A3B8]">
                      Pilih Santri...
                    </span>
                  </>
                )}
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-[#94A3B8] transition-transform ${santriOpen ? "rotate-180" : ""}`}
                />
              </button>

              {santriOpen && (
                <div className="absolute z-30 mt-2 w-full rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 shadow-xl p-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
                    <input
                      autoFocus
                      type="text"
                      value={santriSearch}
                      onChange={(e) => setSantriSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.preventDefault();
                        if (e.key === "Escape") setSantriOpen(false);
                      }}
                      placeholder="Cari nama, kelas, NIS santri..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-[#FAF7EE] dark:bg-slate-800 border border-[#C5A059]/30 focus:outline-none focus:border-[#1B4D3E]"
                    />
                  </div>
                  <div className="mt-2 max-h-72 overflow-y-auto space-y-1">
                    {santriResults.length === 0 ? (
                      <p className="px-3 py-5 text-center text-[11px] text-[#94A3B8]">
                        Santri tidak ditemukan.
                      </p>
                    ) : (
                      santriResults.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSantriId(s.id);
                            setSantriOpen(false);
                            setSantriSearch("");
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer transition-colors ${
                            s.id === santriId
                              ? "bg-[#1B4D3E]/10 border border-[#1B4D3E]/20"
                              : "hover:bg-[#F8FAFC] dark:hover:bg-slate-800 border border-transparent"
                          }`}
                        >
                          <SantriAvatar santri={s} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-bold text-[#172033] dark:text-slate-100 truncate">
                              {s.name}
                            </span>
                            <span className="block text-[10px] text-[#64748B] truncate">
                              Kelas {s.class} • NIS {s.nis}
                              {s.asrama ? ` • ${s.asrama}` : ""}
                            </span>
                          </span>
                          {s.id === santriId && <Check className="w-3.5 h-3.5 text-[#1B4D3E] shrink-0" />}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-[1fr_170px] gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1.5">Jenis Penilaian</label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setPType("PRESTASI");
                      setSelectedCatId("");
                      setCategory("Akademik KMI");
                      setScore("0.050");
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                      isPrestasi
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-[#64748B] hover:text-emerald-700"
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    Prestasi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPType("PELANGGARAN");
                      setSelectedCatId("");
                      setCategory("Akademik KMI");
                      setScore("-0.050");
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                      !isPrestasi
                        ? "bg-rose-600 text-white shadow-sm"
                        : "text-[#64748B] hover:text-rose-700"
                    }`}
                  >
                    <TrendingDown className="w-3.5 h-3.5" />
                    Pelanggaran
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1.5">Tanggal</label>
                <div className="relative">
                  <CalendarDays className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-8 pr-2 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1.5">
                Indikator / Keterangan *
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedCatId}
                  onChange={(e) => applyCategoryPreset(e.target.value)}
                  className="sm:w-64 px-3 py-2 rounded-xl text-xs bg-[#FAF7EE] dark:bg-slate-800 border border-[#C5A059]/30 text-[#7C6A45] font-semibold"
                >
                  <option value="">Pilih dari master KMI...</option>
                  {matchingCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.category}] {c.indicatorText}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={indicatorText}
                  onChange={(e) => setIndicatorText(e.target.value)}
                  placeholder="Contoh: Juara pidato bahasa Arab / Tidak membawa kitab"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1.5">Tingkat</label>
                <select
                  value={tingkat}
                  onChange={(e) => setTingkat(e.target.value as KmiTingkat)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="Ringan">Ringan</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Berat">Berat</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1.5">Poin KMI</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                />
              </div>
              <div className="col-span-2 sm:col-span-1 flex items-end">
                <p className="text-[10px] leading-snug text-[#94A3B8]">
                  Poin otomatis mengikuti master jika dipilih. Prestasi bernilai positif, pelanggaran negatif.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((open) => !open)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-[#64748B] hover:text-[#1B4D3E] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Detail tambahan (opsional)
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
            </button>

            {showAdvanced && (
              <div className="rounded-2xl border border-[#E2EBF4] dark:border-slate-700 bg-[#F8FAFC]/70 dark:bg-slate-900/40 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kategori</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Mata Pelajaran KBM</label>
                  <select
                    value={activeMapelId}
                    onChange={(e) => setMapelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    <option value="">Umum / Tanpa Mapel</option>
                    {mapelOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.code} • {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Jam Pelajaran</label>
                  <input
                    type="text"
                    value={jpRange}
                    onChange={(e) => setJpRange(e.target.value)}
                    placeholder="Contoh: JP 1-2"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Lokasi / Kelas</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Contoh: Ruang Kelas / Aula"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tindak Lanjut Edukatif</label>
                  <input
                    type="text"
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    placeholder="Teguran lisan / tugas resume"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Bukti (Opsional)</label>
                  <div className="flex items-center gap-1.5">
                    <label className="flex-1 px-3 py-2 rounded-xl text-xs bg-[#FAF7EE] border border-[#C5A059]/30 text-[#A8833E] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span className="truncate">{isUploading ? "Mengunggah..." : proofFileName || "Unggah"}</span>
                      <input type="file" accept="image/*,video/*" onChange={handleProofUpload} className="hidden" />
                    </label>
                    {proofFileName && (
                      <button
                        type="button"
                        onClick={() => {
                          setProofUrl("");
                          setProofFileName("");
                        }}
                        className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 cursor-pointer"
                        aria-label="Hapus bukti"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Catatan</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan pembinaan akademik..."
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#F1F5F9] dark:border-slate-800">
              <p className="text-[11px] text-[#64748B]">
                {selectedSantri ? (
                  <>
                    Untuk <span className="font-bold text-[#172033] dark:text-slate-100">{selectedSantri.name}</span>
                    {selectedSantri.class ? ` • ${selectedSantri.class}` : ""}
                  </>
                ) : (
                  "Pilih santri terlebih dahulu."
                )}
              </p>
              <button
                type="submit"
                disabled={isSaving || isUploading || !selectedSantri}
                className="px-5 py-2.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
              >
                {isSaving ? "Menyimpan..." : "Simpan Penilaian"}
              </button>
            </div>
          </form>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div>
            <h2 className="text-sm font-bold text-[#172033] dark:text-slate-100">Riwayat Penilaian</h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Catatan terbaru prestasi & pelanggaran KMI.</p>
          </div>
          <div className="flex items-center gap-1.5">
            {(["ALL", "PRESTASI", "PELANGGARAN"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                  typeFilter === t
                    ? "bg-[#1B4D3E] text-white"
                    : "bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
                }`}
              >
                {t === "ALL" ? "Semua" : t === "PRESTASI" ? "Prestasi" : "Pelanggaran"}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari santri atau indikator..."
            className="w-full sm:max-w-xs pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          {pagedList.map((item) => (
            <Card key={item.id} className="p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      item.type === "PRESTASI"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                    }`}
                  >
                    {item.type}
                  </span>
                  <span className="text-xs font-black text-[#172033] dark:text-slate-100">
                    {item.score > 0 ? "+" : ""}
                    {formatKmiScore3(item.score)}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">
                  {item.santriName} ({item.santriClass})
                </p>
                <p className="text-[11px] font-semibold text-[#A8833E]">{item.category}</p>
                {item.mapelName && (
                  <p className="text-[10px] font-bold text-[#1B4D3E] dark:text-emerald-300">
                    Mapel: {item.mapelName}
                  </p>
                )}
                <p className="text-xs text-[#475569] dark:text-slate-300 line-clamp-2">{item.indicatorText}</p>
                {item.followUp && (
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                    Tindak lanjut: {item.followUp}
                  </p>
                )}
                <p className="text-[10px] text-[#64748B]">
                  {item.date} {item.jpRange ? `| ${item.jpRange}` : ""} {item.location ? `| ${item.location}` : ""}
                </p>
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                {item.proofUrl && (
                  <a
                    href={item.proofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-[#FAF7EE] border border-[#C5A059]/30 text-[11px] font-bold text-[#A8833E]"
                  >
                    Bukti
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => deleteKmiPenilaianItem(item.id)}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              </div>
            </Card>
          ))}
        </div>

        {filteredList.length === 0 && (
          <Card className="p-8 text-center text-xs text-[#64748B]">
            Belum ada catatan penilaian yang cocok.
          </Card>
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
