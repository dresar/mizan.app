"use client";

import React, { useMemo, useState } from "react";
import { Award, Search, Trash2, Upload } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { KmiPenilaianType, KmiTingkat } from "@/lib/kmi-types";
import { formatKmiScore3, getWibTodayDate } from "@/lib/kmi-utils";
import { uploadKmiProofFile } from "@/lib/kmi-api";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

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
  const [category, setCategory] = useState("Disiplin Kelas");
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

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | KmiPenilaianType>("ALL");
  const [page, setPage] = useState(1);

  const matchingCategories = useMemo(
    () => kmiCategories.filter((c) => c.type === pType),
    [kmiCategories, pType]
  );

  const activeSantri = useMemo(
    () => scopedSantri.find((s) => s.id === santriId) || scopedSantri[0],
    [scopedSantri, santriId]
  );

  const mapelOptions = useMemo(() => {
    const base = !activeSantri
      ? kmiMapelList.filter((m) => m.isActive)
      : kmiMapelList.filter((m) => {
          const level = activeSantri.class.match(/^\d+/)?.[0] || "";
          return (
            m.isActive &&
            (!m.gender || m.gender === "Semua" || m.gender === activeSantri.gender) &&
            (!m.tingkat || m.tingkat === "Semua" || m.tingkat === level)
          );
        });
    if (activeRole !== "GURU" || !activeSantri) return base;
    const taught = new Set(
      kmiJadwalList
        .filter((j) => {
          if (!j.isActive) return false;
          if (j.class && activeSantri.class && j.class.toLowerCase() !== activeSantri.class.toLowerCase()) return false;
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
  }, [kmiMapelList, activeSantri, activeRole, kmiJadwalList, currentUser]);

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
    if (!activeSantri || !indicatorText.trim()) return;
    setIsSaving(true);
    try {
      const res = await addKmiPenilaian({
        santriId: activeSantri.id,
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

  return (
    <RoleShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
            Penilaian Akademik KMI
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Catat prestasi maupun pelanggaran akademis KMI. Perubahan poin hanya memengaruhi skor KMI.
          </p>
        </div>

        {activeRole === "GURU" && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
            Guru pengampu dapat mencatat penilaian baik (prestasi) maupun buruk (pelanggaran) murid KMI.
            Absensi KBM tetap dikelola staff KMI.
          </div>
        )}

        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1B4D3E]">
            <Award className="w-4 h-4" />
            <span>Input Prestasi / Pelanggaran KMI</span>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Santri</label>
              <select
                value={activeSantri?.id || ""}
                onChange={(e) => setSantriId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              >
                {scopedSantri.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.class})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Jenis</label>
              <select
                value={pType}
                onChange={(e) => {
                  const next = e.target.value as KmiPenilaianType;
                  setPType(next);
                  setSelectedCatId("");
                  setScore(next === "PRESTASI" ? "0.050" : "-0.050");
                }}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              >
                <option value="PELANGGARAN">Pelanggaran KMI</option>
                <option value="PRESTASI">Prestasi Akademik</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Mata Pelajaran KBM</label>
              <select
                value={activeMapelId}
                onChange={(e) => setMapelId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              >
                <option value="">-- Umum / Tanpa Mapel --</option>
                {mapelOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} • {m.name} ({m.kelompok})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Pilih dari Master KMI</label>
              <select
                value={selectedCatId}
                onChange={(e) => applyCategoryPreset(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              >
                <option value="">-- Pilih Indikator Tersimpan atau Ketik Manual --</option>
                {matchingCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.category}] {c.indicatorText} ({c.defaultScore > 0 ? "+" : ""}
                    {formatKmiScore3(c.defaultScore)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kategori</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Indikator / Keterangan</label>
              <input
                type="text"
                required
                value={indicatorText}
                onChange={(e) => setIndicatorText(e.target.value)}
                placeholder="Contoh: Juara pidato bahasa Arab / Tidak membawa kitab"
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tingkat</label>
                <select
                  value={tingkat}
                  onChange={(e) => setTingkat(e.target.value as KmiTingkat)}
                  className="w-full px-2.5 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="Ringan">Ringan</option>
                  <option value="Sedang">Sedang</option>
                  <option value="Berat">Berat</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1">Poin KMI</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Jam Pelajaran</label>
              <input
                type="text"
                value={jpRange}
                onChange={(e) => setJpRange(e.target.value)}
                placeholder="Contoh: JP 1-2"
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Lokasi / Kelas</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Ruang Kelas / Aula"
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Bukti (Opsional)</label>
              <label className="w-full px-3 py-2 rounded-xl text-xs bg-[#FAF7EE] border border-[#C5A059]/30 text-[#A8833E] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span className="truncate">{isUploading ? "Mengunggah..." : proofFileName || "Unggah"}</span>
                <input type="file" accept="image/*,video/*" onChange={handleProofUpload} className="hidden" />
              </label>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tindak Lanjut Edukatif</label>
              <input
                type="text"
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                placeholder="Teguran lisan / tugas resume / panggil wali kelas"
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Catatan</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan pembinaan akademik..."
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div className="flex items-end justify-end">
              <button
                type="submit"
                disabled={isSaving || isUploading || !activeSantri}
                className="w-full sm:w-auto px-5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Simpan
              </button>
            </div>
          </form>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari santri atau indikator..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            />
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
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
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
