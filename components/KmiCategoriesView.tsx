"use client";

import React, { useMemo, useState } from "react";
import { CalendarOff, Plus, Search, Sliders, Trash2, Pencil } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { KmiCategoryRecord, KmiPenilaianType, KmiTingkat } from "@/lib/kmi-types";
import { formatKmiScore3 } from "@/lib/kmi-utils";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

export function KmiCategoriesView() {
  const {
    currentUser,
    activeRole,
    kmiCategories,
    kmiHolidays,
    addKmiCategory,
    updateKmiCategoryItem,
    deleteKmiCategoryItem,
    addKmiHoliday,
    deleteKmiHolidayItem,
  } = useMizan();

  const [tab, setTab] = useState<"kategori" | "libur">("kategori");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | KmiPenilaianType>("ALL");
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catType, setCatType] = useState<KmiPenilaianType>("PELANGGARAN");
  const [catGroup, setCatGroup] = useState("Disiplin Kelas");
  const [indicatorText, setIndicatorText] = useState("");
  const [tingkat, setTingkat] = useState<KmiTingkat>("Ringan");
  const [defaultScore, setDefaultScore] = useState("-0.050");

  const [holidayDate, setHolidayDate] = useState("");
  const [holidayKet, setHolidayKet] = useState("");
  const [holidayScope, setHolidayScope] = useState<"Semua" | "Putra" | "Putri">("Semua");
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [isSavingHoliday, setIsSavingHoliday] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredCats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kmiCategories.filter((c) => {
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.category.toLowerCase().includes(q) ||
        c.indicatorText.toLowerCase().includes(q) ||
        c.tingkat.toLowerCase().includes(q)
      );
    });
  }, [kmiCategories, search, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCats.length / PAGE_SIZE));
  const pagedCats = useMemo(
    () => filteredCats.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredCats, page]
  );

  const resetForm = () => {
    setEditingId(null);
    setCatType("PELANGGARAN");
    setCatGroup("Disiplin Kelas");
    setIndicatorText("");
    setTingkat("Ringan");
    setDefaultScore("-0.050");
    setShowForm(false);
  };

  const handleEdit = (item: KmiCategoryRecord) => {
    setEditingId(item.id);
    setCatType(item.type);
    setCatGroup(item.category);
    setIndicatorText(item.indicatorText);
    setTingkat(item.tingkat);
    setDefaultScore(formatKmiScore3(item.defaultScore));
    setShowForm(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingCategory) return;
    setIsSavingCategory(true);
    try {
      const parsedScore = parseFloat(defaultScore) || 0;
      const payload = {
        type: catType,
        category: catGroup.trim() || "Akademik KMI",
        indicatorText: indicatorText.trim(),
        tingkat,
        defaultScore: catType === "PELANGGARAN" ? -Math.abs(parsedScore) : Math.abs(parsedScore),
      };
      const res = editingId
        ? await updateKmiCategoryItem({ id: editingId, ...payload })
        : await addKmiCategory(payload);
      if (res.success) resetForm();
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingHoliday || !holidayDate || !holidayKet.trim()) return;
    setIsSavingHoliday(true);
    try {
      const res = await addKmiHoliday({
        date: holidayDate,
        keterangan: holidayKet.trim(),
        scope: holidayScope,
        createdBy: currentUser?.name || "KMI",
      });
      if (res.success) {
        setHolidayDate("");
        setHolidayKet("");
      }
    } finally {
      setIsSavingHoliday(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await deleteKmiCategoryItem(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteHoliday = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await deleteKmiHolidayItem(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
            Master Kategori & Kalender Libur KMI
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Kelola indikator prestasi, pelanggaran akademis, dan hari libur sekolah KMI.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("kategori")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "kategori"
                ? "bg-[#1B4D3E] text-white"
                : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
            }`}
          >
            Kategori
          </button>
          <button
            type="button"
            onClick={() => setTab("libur")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "libur"
                ? "bg-[#1B4D3E] text-white"
                : "bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
            }`}
          >
            Libur
          </button>
        </div>
      </div>

      {tab === "kategori" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari kategori atau indikator..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 focus:outline-none focus:border-[#1B4D3E]"
                />
              </div>
              {(["ALL", "PRESTASI", "PELANGGARAN"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setPage(1);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    typeFilter === t
                      ? "bg-[#1B4D3E] text-white"
                      : "bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
                  }`}
                >
                  {t === "ALL" ? "Semua" : t === "PRESTASI" ? "Prestasi" : "Pelanggaran"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (showForm) resetForm();
                else setShowForm(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showForm ? "Tutup" : "Tambah"}</span>
            </button>
          </div>

          {showForm && (
            <Card className="p-4 space-y-3 border border-[#1B4D3E]/25">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B4D3E]">
                <Sliders className="w-4 h-4" />
                <span>{editingId ? "Ubah Kategori KMI" : "Tambah Kategori KMI Baru"}</span>
              </div>
              <form onSubmit={handleSaveCategory} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Jenis</label>
                  <select
                    value={catType}
                    onChange={(e) => {
                      const val = e.target.value as KmiPenilaianType;
                      setCatType(val);
                      setDefaultScore(val === "PRESTASI" ? "0.050" : "-0.050");
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  >
                    <option value="PRESTASI">Prestasi Akademik</option>
                    <option value="PELANGGARAN">Pelanggaran KMI</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kategori</label>
                  <input
                    type="text"
                    required
                    value={catGroup}
                    onChange={(e) => setCatGroup(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-[#64748B] block mb-1">Indikator KMI</label>
                  <input
                    type="text"
                    required
                    value={indicatorText}
                    onChange={(e) => setIndicatorText(e.target.value)}
                    placeholder="Contoh: Terlambat masuk kelas tanpa izin"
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
                    <label className="text-[11px] font-bold text-[#64748B] block mb-1">Poin</label>
                    <input
                      type="number"
                      step="0.001"
                      required
                      value={defaultScore}
                      onChange={(e) => setDefaultScore(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-5 flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSavingCategory}
                    onClick={resetForm}
                    className="px-4 py-2 rounded-xl border border-[#E2EBF4] text-xs font-bold text-[#64748B] cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingCategory}
                    className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingCategory ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </Card>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            {pagedCats.map((cat) => (
              <Card key={cat.id} className="p-3.5 flex flex-col justify-between gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        cat.type === "PRESTASI"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {cat.type}
                    </span>
                    <span className="text-xs font-black text-[#172033] dark:text-slate-100">
                      {cat.defaultScore > 0 ? "+" : ""}
                      {formatKmiScore3(cat.defaultScore)}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-[#A8833E]">{cat.category}</p>
                  <p className="text-xs font-semibold text-[#172033] dark:text-slate-200 line-clamp-2">
                    {cat.indicatorText}
                  </p>
                  <span className="inline-block text-[10px] font-bold text-[#64748B] bg-[#F1F5F9] dark:bg-slate-800 px-2 py-0.5 rounded-md">
                    {cat.tingkat}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busyId === cat.id}
                    onClick={() => handleEdit(cat)}
                    className="px-2.5 py-1 rounded-lg border border-[#E2EBF4] text-[11px] font-bold text-[#172033] dark:text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Ubah</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === cat.id}
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{busyId === cat.id ? "..." : "Hapus"}</span>
                  </button>
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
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
        </>
      ) : (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1B4D3E] mb-3">
              <CalendarOff className="w-4 h-4" />
              <span>Tambah Hari Libur Sekolah KMI (Jumat otomatis libur)</span>
            </div>
            <form onSubmit={handleSaveHoliday} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="text-[11px] font-bold text-[#64748B] block mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-[#64748B] block mb-1">Keterangan Libur</label>
                <input
                  type="text"
                  required
                  value={holidayKet}
                  onChange={(e) => setHolidayKet(e.target.value)}
                  placeholder="Contoh: Hari Besar Islam / Rapat Dewan Guru"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                />
              </div>
              <div className="flex items-end gap-2">
                <select
                  value={holidayScope}
                  onChange={(e) => setHolidayScope(e.target.value as "Semua" | "Putra" | "Putri")}
                  className="flex-1 px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="Semua">Semua</option>
                  <option value="Putra">Putra</option>
                  <option value="Putri">Putri</option>
                </select>
                <button
                  type="submit"
                  disabled={isSavingHoliday}
                  className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingHoliday ? "..." : "Simpan"}
                </button>
              </div>
            </form>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            {kmiHolidays.map((h) => (
              <Card key={h.id} className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#172033] dark:text-slate-100">{h.date}</p>
                  <p className="text-xs text-[#475569] dark:text-slate-300 truncate">{h.keterangan}</p>
                  <span className="text-[10px] font-bold text-[#A8833E]">Unit: {h.scope}</span>
                </div>
                <button
                  type="button"
                  disabled={busyId === h.id}
                  onClick={() => handleDeleteHoliday(h.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {busyId === h.id ? "..." : "Hapus"}
                </button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
