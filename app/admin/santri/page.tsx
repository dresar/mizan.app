"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  Users,
  Plus,
  Trash2,
  CalendarCheck,
  Award,
  ChevronRight,
  ExternalLink,
  Download,
  Upload,
  FileSpreadsheet,
  FileCode,
  Edit,
  X,
  Check,
  GraduationCap,
  LayoutGrid,
  List,
  MoreVertical,
  SlidersHorizontal,
  Eye,
  Edit2,
  ChevronDown,
  User
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card, CardSub, CardInset } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { ScoreBar } from "@/components/ui/ScoreBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { DeleteModal } from "@/components/ui/DeleteModal";
import { Pagination } from "@/components/ui/Pagination";
import { Santri } from "@/lib/mock-data";
import * as XLSX from "xlsx";

export default function AdminSantriPage() {
  const {
    santriList,
    kelasList,
    deleteSantri,
    deleteSantriBulk,
    showToast
  } = useMizan();

  const [selectedSantriIds, setSelectedSantriIds] = useState<string[]>([]);
  const [isBulkDeleteMode, setIsBulkDeleteMode] = useState(false);
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    ids: string[];
    name?: string;
    count?: number;
    isLoading?: boolean;
  }>({
    isOpen: false,
    ids: []
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGender, setSelectedGender] = useState<"ALL" | "Putra" | "Putri">("ALL");
  const [selectedClass, setSelectedClass] = useState<string>("ALL");
  const [showToolsDropdown, setShowToolsDropdown] = useState(false);

  const filteredSantri = useMemo(() => {
    return santriList.filter((s) => {
      const matchSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.nis.includes(searchQuery);
      const matchGender =
        selectedGender === "ALL" || s.gender === selectedGender;
      const matchClass =
        selectedClass === "ALL" || s.class === selectedClass;
      return matchSearch && matchGender && matchClass;
    });
  }, [santriList, searchQuery, selectedGender, selectedClass]);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedGender, selectedClass]);

  const totalPages = Math.max(1, Math.ceil(filteredSantri.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedSantri = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSantri.slice(start, start + PAGE_SIZE);
  }, [filteredSantri, safePage]);

  const [visibleSantriColumns, setVisibleSantriColumns] = useState({
    checkbox: true,
    avatar: true,
    nis: true,
    gender: true,
    class: true,
    wali: true,
    score: true,
    kehadiran: true,
    action: true
  });
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState(false);
  const columnDropdownRef = React.useRef<HTMLDivElement>(null);

  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const actionMenuRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        columnDropdownRef.current &&
        !columnDropdownRef.current.contains(event.target as Node)
      ) {
        setIsColumnDropdownOpen(false);
      }
      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(event.target as Node)
      ) {
        setActiveActionMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const putraCount = santriList.filter((s) => s.gender === "Putra").length;
  const putriCount = santriList.filter((s) => s.gender === "Putri").length;

  const handleDownloadTemplate = () => {
    const sampleRows = [
      {
        nis: "20240811",
        name: "Ahmad Fatih Pratama",
        gender: "Putra",
        class: "1A",
        wali_name: "H. Pratama",
        wali_phone: "081234567801",
        base_score: 70
      },
      {
        nis: "20240812",
        name: "Nur Aisyah Azzahra",
        gender: "Putri",
        class: "1C",
        wali_name: "H. Sulaiman",
        wali_phone: "081234567802",
        base_score: 70
      },
      {
        nis: "20240813",
        name: "Muhammad Rayhan",
        gender: "Putra",
        class: "1B",
        wali_name: "Drs. H. Mulyadi",
        wali_phone: "081234567803",
        base_score: 70
      },
      {
        nis: "20240814",
        name: "Khadijah Zahra",
        gender: "Putri",
        class: "1D",
        wali_name: "Hj. Siti Aminah",
        wali_phone: "081234567804",
        base_score: 70
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    worksheet["!cols"] = [
      { wch: 14 },
      { wch: 24 },
      { wch: 10 },
      { wch: 10 },
      { wch: 20 },
      { wch: 16 },
      { wch: 12 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template Santri");
    XLSX.writeFile(workbook, "template_import_santri.xlsx");
  };

  const handleExportCsv = () => {
    let csv = "NIS,Nama Santri,Gender,Kelas,Skor Akhlak,Status,Wali Santri,No HP Wali,Hadir,Alpa\n";
    filteredSantri.forEach((s) => {
      csv += `"${s.nis}","${s.name}","${s.gender}","${s.class}","${s.currentScore}","${s.status}","${s.waliName || ""}","${s.waliPhone || ""}","${s.totalHadir || 28}","${s.totalAlpa || 0}"\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `data_santri_mizan_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJson = () => {
    const payload = {
      app: "MIZAN",
      institution: "Pondok Pesantren Modern Raudhatussalam Mahato",
      exportedAt: new Date().toISOString(),
      count: filteredSantri.length,
      santri: filteredSantri
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `backup_santri_mizan_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Data santri berhasil dicadangkan");
  };

  const toggleSelectSantri = (id: string) => {
    setSelectedSantriIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const pageIds = paginatedSantri.map((s) => s.id);
    const isAllPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedSantriIds.includes(id));
    if (isAllPageSelected) {
      setSelectedSantriIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedSantriIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleOpenDeleteSingle = (santri: Santri) => {
    setDeleteModalState({
      isOpen: true,
      ids: [santri.id],
      name: santri.name,
      count: 1
    });
  };

  const handleOpenDeleteBulk = () => {
    if (selectedSantriIds.length === 0) return;
    setDeleteModalState({
      isOpen: true,
      ids: selectedSantriIds,
      count: selectedSantriIds.length
    });
  };

  const handleConfirmDelete = async () => {
    if (deleteModalState.ids.length === 0) return;
    setDeleteModalState((prev) => ({ ...prev, isLoading: true }));
    try {
      if (deleteModalState.ids.length === 1) {
        await deleteSantri(deleteModalState.ids[0]);
      } else {
        await deleteSantriBulk(deleteModalState.ids);
      }
      setSelectedSantriIds((prev) => prev.filter((id) => !deleteModalState.ids.includes(id)));
      setIsBulkDeleteMode(false);
      setDeleteModalState({ isOpen: false, ids: [] });
    } finally {
      setDeleteModalState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <RoleShell>
      <div className="w-full space-y-4 overflow-x-hidden pb-36">
        <div className="mizan-card relative z-30 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-2xl font-serif font-black text-[#172033] tracking-tight">
              Data Santri & Santriwati
            </h1>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Kelola profil santri, pembagian kelas, impor berkas, serta ekspor rekapitulasi
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowToolsDropdown(!showToolsDropdown)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] text-[#172033] text-xs font-bold hover:bg-white transition-colors shadow-2xs"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#1B4D3E]" />
                <span>Tools</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#64748B] transition-transform duration-200 ${
                    showToolsDropdown ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showToolsDropdown && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowToolsDropdown(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-white border border-[#E2EBF4] shadow-lg py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsDropdown(false);
                        handleDownloadTemplate();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC] flex items-center gap-2.5 transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#A8833E]" />
                      <span>Format Template Excel</span>
                    </button>

                    <Link
                      href="/admin/santri/impor"
                      onClick={() => setShowToolsDropdown(false)}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] flex items-center gap-2.5 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Import Berkas CSV/Excel</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsDropdown(false);
                        handleExportCsv();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#065F46] hover:bg-[#ECFDF5] flex items-center gap-2.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[#065F46]" />
                      <span>Ekspor Data Santri</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsDropdown(false);
                        handleExportJson();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#854D0E] hover:bg-[#FAF7EE] flex items-center gap-2.5 transition-colors"
                    >
                      <FileCode className="w-3.5 h-3.5 text-[#C5A059]" />
                      <span>Cadangkan Data (Backup)</span>
                    </button>

                    <div className="my-1 border-t border-[#F1F5F9]" />

                    <Link
                      href="/admin/kelas"
                      onClick={() => setShowToolsDropdown(false)}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#A8833E] hover:bg-[#FAF7EE] flex items-center gap-2.5 transition-colors"
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-[#A8833E]" />
                      <span>Manajemen Kelas</span>
                    </Link>
                  </div>
                </>
              )}
            </div>

            <Link
              href="/admin/santri/tambah"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full mizan-pill bg-white max-w-md text-xs font-bold">
          <button
            type="button"
            onClick={() => setSelectedGender("ALL")}
            className={`flex-1 py-1.5 px-3 rounded-full transition-all text-center ${
              selectedGender === "ALL"
                ? "bg-[#1B4D3E] text-white shadow-xs"
                : "text-[#64748B] hover:text-[#172033]"
            }`}
          >
            Semua ({santriList.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedGender("Putra")}
            className={`flex-1 py-1.5 px-3 rounded-full transition-all text-center ${
              selectedGender === "Putra"
                ? "bg-[#1B4D3E] text-white shadow-xs"
                : "text-[#64748B] hover:text-[#172033]"
            }`}
          >
            L ({putraCount})
          </button>
          <button
            type="button"
            onClick={() => setSelectedGender("Putri")}
            className={`flex-1 py-1.5 px-3 rounded-full transition-all text-center ${
              selectedGender === "Putri"
                ? "bg-[#1B4D3E] text-white shadow-xs"
                : "text-[#64748B] hover:text-[#172033]"
            }`}
          >
            P ({putriCount})
          </button>
        </div>

        <Card className="p-3 sm:p-4 bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama santri atau NIS..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF7F2] border border-[#E2EBF4] rounded-2xl text-[#172033]"
              />
            </div>

            <div>
              <select
                aria-label="Filter kelas santri"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2EBF4] rounded-2xl text-[#172033] font-bold"
              >
                <option value="ALL">Semua Kelas</option>
                {kelasList.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {filteredSantri.length === 0 ? (
          <EmptyState
            title="Santri tidak ditemukan"
            description="Tidak ada data santri yang cocok dengan kriteria filter gender atau kelas."
            action={{
              label: "Reset",
              onClick: () => {
                setSearchQuery("");
                setSelectedGender("ALL");
                setSelectedClass("ALL");
              }
            }}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 px-1 py-1">
              <div className="flex items-center gap-2">
                {!isBulkDeleteMode ? (
                  <button
                    type="button"
                    onClick={() => setIsBulkDeleteMode(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#E2E8F0] bg-white text-[#64748B] hover:text-red-600 hover:border-red-200 hover:bg-red-50/50 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    <span>Hapus Massal</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 animate-in fade-in duration-150">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                        paginatedSantri.length > 0 && paginatedSantri.every((s) => selectedSantriIds.includes(s.id))
                          ? "bg-[#1B4D3E] text-white border-[#1B4D3E]"
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{paginatedSantri.length > 0 && paginatedSantri.every((s) => selectedSantriIds.includes(s.id)) ? "Batal Semua" : "Pilih Semua"}</span>
                    </button>
                    {selectedSantriIds.length > 0 && (
                      <span className="text-xs text-[#64748B] font-medium">
                        {selectedSantriIds.length} terpilih
                      </span>
                    )}
                    {selectedSantriIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleOpenDeleteBulk}
                        className="px-3.5 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus ({selectedSantriIds.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsBulkDeleteMode(false);
                        setSelectedSantriIds([]);
                      }}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors flex items-center gap-1 cursor-pointer active:scale-95"
                      title="Batalkan penghapusan massal"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Batal</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">

                <div className="flex items-center p-0.5 rounded-xl bg-white border border-[#E2EBF4] shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                      viewMode === "grid"
                        ? "bg-[#1B4D3E] text-white shadow-2xs"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                    title="Tampilan Grid"
                    aria-label="Grid"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`p-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                      viewMode === "list"
                        ? "bg-[#1B4D3E] text-white shadow-2xs"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                    title="Tampilan List"
                    aria-label="List"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative shrink-0" ref={columnDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#172033] text-xs font-bold hover:bg-[#FAF7EE] transition-colors shadow-2xs cursor-pointer"
                    title="Pilih kolom atau atribut yang ditampilkan"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#A8833E]" />
                    <span>Kolom</span>
                    <ChevronDown className={`w-3 h-3 text-[#64748B] transition-transform ${isColumnDropdownOpen ? "rotate-180" : ""}`} />
                  </button>

                  {isColumnDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white shadow-xl border border-[#E2EBF4] z-50 p-2 space-y-1 animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-2 py-1 border-b border-[#F1F5F9] text-[11px] font-bold text-[#64748B]">
                        Informasi Ditampilkan
                      </div>
                      {[
                        { key: "checkbox", label: "Kotak Pilihan" },
                        { key: "avatar", label: "Foto Santri" },
                        { key: "nis", label: "NIS Santri" },
                        { key: "gender", label: "Gender" },
                        { key: "class", label: "Kelas Santri" },
                        { key: "wali", label: "Nama Wali" },
                        { key: "score", label: "Skor Akhlak" },
                        { key: "kehadiran", label: "Kehadiran" },
                        { key: "action", label: "Menu Aksi" }
                      ].map((col) => {
                        const isChecked = visibleSantriColumns[col.key as keyof typeof visibleSantriColumns];
                        return (
                          <label
                            key={col.key}
                            className="flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-[#FAF7EE] text-xs font-semibold text-[#172033] cursor-pointer"
                          >
                            <span>{col.label}</span>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setVisibleSantriColumns((prev) => ({
                                  ...prev,
                                  [col.key]: !isChecked
                                }))
                              }
                              className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E] cursor-pointer"
                            />
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {viewMode === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-5">
              {paginatedSantri.map((santri) => {
                const isSelected = selectedSantriIds.includes(santri.id);
                const defaultAvatar =
                  santri.gender === "Putri"
                    ? "/default-avatar-ustadzah.jpg"
                    : "/default-avatar-ustadz.jpg";
                const santriPhoto = santri.avatarUrl || defaultAvatar;

                return (
                  <div
                    key={santri.id}
                    className={`group relative rounded-2xl sm:rounded-3xl overflow-hidden bg-white border border-[#E2EBF4] shadow-2xs hover:shadow-2xl hover:border-[#1B4D3E]/40 hover:-translate-y-1.5 transition-all duration-500 flex flex-col justify-between text-left ${
                      isSelected ? "ring-2 ring-red-400 bg-red-50/20" : ""
                    }`}
                  >
                    <Link
                      href={`/guru/santri/${santri.id}`}
                      className="sheen-wrapper relative w-full aspect-square overflow-hidden bg-[#0E271F] shrink-0 block"
                      title="Lihat profil santri"
                    >
                      {isBulkDeleteMode && visibleSantriColumns.checkbox && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2 left-2 z-10 p-1.5 rounded-xl bg-white/90 backdrop-blur-xs border border-white/60 shadow-xs animate-in fade-in zoom-in-95 duration-150"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectSantri(santri.id)}
                            className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E] cursor-pointer block"
                            aria-label={`Pilih ${santri.name}`}
                          />
                        </div>
                      )}

                      <img
                        src={santriPhoto}
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (target.src !== defaultAvatar && !target.src.endsWith(defaultAvatar)) {
                            target.src = defaultAvatar;
                          }
                        }}
                        alt={santri.name}
                        className="w-full h-full object-cover object-top group-hover:scale-108 transition-transform duration-700 ease-out"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-10 sm:h-14 bg-gradient-to-t from-white via-white/50 to-transparent pointer-events-none" />
                    </Link>

                    <div className="p-2.5 sm:p-4 flex flex-col justify-between flex-1 bg-white space-y-2.5">
                      <div className="space-y-1 sm:space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          {visibleSantriColumns.class && (
                            <span className="px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-mono font-black bg-[#1B4D3E]/10 text-[#1B4D3E] border border-[#1B4D3E]/20 whitespace-nowrap">
                              {santri.class}
                            </span>
                          )}
                          {visibleSantriColumns.gender && (
                            <span
                              className={`px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-full text-[9px] sm:text-[10px] font-bold border shrink-0 ${
                                santri.gender === "Putra"
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : "bg-[#FAF7EE] text-[#A8833E] border-[#C5A059]/40"
                              }`}
                            >
                              {santri.gender === "Putra" ? "L" : "P"}
                            </span>
                          )}
                        </div>

                        <div>
                          {visibleSantriColumns.nis && (
                            <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-widest text-[#C5A059] block font-mono">
                              NIS: {santri.nis}
                            </span>
                          )}
                          <h4 className="text-xs sm:text-sm font-black text-[#172033] group-hover:text-[#1B4D3E] transition-colors truncate mt-0.5">
                            {santri.name}
                          </h4>
                          {visibleSantriColumns.wali && (
                            <p className="text-[10px] sm:text-xs text-[#64748B] flex items-center gap-1 pt-0.5 truncate">
                              <User className="w-3 h-3 text-[#C5A059] shrink-0" />
                              <span>{santri.waliName || "Wali Santri"}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#E2EBF4] flex items-center justify-between text-[10px] sm:text-xs">
                        {visibleSantriColumns.score && (
                          <span className="text-[#64748B] font-medium">Skor Akhlak</span>
                        )}
                        {visibleSantriColumns.score && (
                          <span className="font-mono font-bold text-[#1B4D3E] bg-[#ECFDF5] border border-[#A7F3D0] px-1.5 sm:px-2 py-0.5 rounded-lg shadow-2xs">
                            {santri.currentScore.toFixed(2).replace(".", ",")}
                          </span>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-1.5 pt-0.5 sm:pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/guru/santri/${santri.id}`}
                          className="flex-1 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#1B4D3E] text-white hover:bg-[#153e32] text-[10px] sm:text-xs font-bold text-center transition-all shadow-2xs active:scale-95 cursor-pointer truncate"
                        >
                          Detail
                        </Link>

                        {visibleSantriColumns.action && (
                          <div
                            className="relative inline-block text-left"
                            ref={activeActionMenuId === santri.id ? actionMenuRef : null}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setActiveActionMenuId(activeActionMenuId === santri.id ? null : santri.id)
                              }
                              className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#FAF7F2] text-[#64748B] hover:text-[#172033] flex items-center justify-center transition-all shadow-2xs cursor-pointer active:scale-95"
                              title="Opsi Aksi"
                              aria-label="Opsi Aksi"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {activeActionMenuId === santri.id && (
                              <div className="absolute right-0 bottom-full mb-1.5 w-44 rounded-2xl bg-white shadow-xl border border-[#E2EBF4] z-50 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                                <Link
                                  href={`/admin/santri/edit?id=${santri.id}&back=${encodeURIComponent("/admin/santri")}`}
                                  onClick={() => setActiveActionMenuId(null)}
                                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#C5A059] text-left transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-[#C5A059]" />
                                  <span>Ubah Data & Foto</span>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    handleOpenDeleteSingle(santri);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 text-left transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                  <span>Hapus Santri</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            ) : (
              <div className="space-y-2">
                {paginatedSantri.map((santri) => {
                  const isSelected = selectedSantriIds.includes(santri.id);
                  const defaultAvatar =
                    santri.gender === "Putri"
                      ? "/default-avatar-ustadzah.jpg"
                      : "/default-avatar-ustadz.jpg";
                  const santriPhoto = santri.avatarUrl || defaultAvatar;

                  return (
                    <div
                      key={santri.id}
                      className={`p-3 sm:p-3.5 rounded-2xl bg-white border border-[#E2EBF4] hover:border-[#1B4D3E]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                        isSelected ? "ring-2 ring-red-400 bg-red-50/20" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isBulkDeleteMode && visibleSantriColumns.checkbox && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectSantri(santri.id)}
                            className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E] cursor-pointer shrink-0 animate-in fade-in duration-150"
                            aria-label={`Pilih ${santri.name}`}
                          />
                        )}

                        {visibleSantriColumns.avatar && (
                          <Link
                            href={`/guru/santri/${santri.id}`}
                            className="group/avatar relative w-11 h-11 rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#FAF7EE] shadow-2xs shrink-0 hover:scale-105 hover:ring-2 hover:ring-[#1B4D3E] transition-all block"
                            title="Lihat profil santri"
                          >
                            <img
                              src={santriPhoto}
                              alt={santri.name}
                              onError={(e) => {
                                const target = e.currentTarget;
                                if (target.src !== defaultAvatar && !target.src.endsWith(defaultAvatar)) {
                                  target.src = defaultAvatar;
                                }
                              }}
                              className="w-full h-full object-cover object-top"
                            />
                          </Link>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-xs sm:text-sm text-[#172033] truncate">
                              {santri.name}
                            </h3>
                            {visibleSantriColumns.gender && (
                              <span
                                className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                  santri.gender === "Putra"
                                    ? "bg-[#ECFDF5] text-[#065F46]"
                                    : "bg-[#FAF7EE] text-[#A8833E]"
                                }`}
                              >
                                {santri.gender === "Putra" ? "L" : "P"}
                              </span>
                            )}
                            {visibleSantriColumns.class && (
                              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#EEF2F6] text-[#172033] whitespace-nowrap">
                                {santri.class}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-[#64748B] mt-0.5 flex-wrap">
                            {visibleSantriColumns.nis && (
                              <span>
                                NIS: <strong className="font-mono text-[#172033]">{santri.nis}</strong>
                              </span>
                            )}
                            {visibleSantriColumns.wali && santri.waliName && (
                              <>
                                <span>•</span>
                                <span className="truncate max-w-[140px]">Wali: {santri.waliName}</span>
                              </>
                            )}
                            {santri.asrama && (
                              <>
                                <span>•</span>
                                <span>{santri.asrama}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-0 border-[#F1F5F9]">
                        <div className="flex items-center gap-3 text-right">
                          {visibleSantriColumns.score && (
                            <div>
                              <span className="text-[9px] text-[#94A3B8] font-bold block uppercase">
                                Skor Akhlak
                              </span>
                              <span className="text-xs sm:text-sm font-black font-mono text-[#1B4D3E]">
                                {santri.currentScore.toFixed(3).replace(".", ",")}
                              </span>
                            </div>
                          )}
                          {visibleSantriColumns.kehadiran && (
                            <div>
                              <span className="text-[9px] text-[#94A3B8] block font-bold uppercase">
                                Kehadiran
                              </span>
                              <span className="text-xs sm:text-sm font-black font-mono text-[#065F46]">
                                {santri.totalHadir || 0} Hari
                              </span>
                            </div>
                          )}
                        </div>

                        {visibleSantriColumns.action && (
                          <div
                            className="relative inline-block text-left ml-auto shrink-0"
                            ref={activeActionMenuId === santri.id ? actionMenuRef : null}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveActionMenuId(activeActionMenuId === santri.id ? null : santri.id);
                              }}
                              className="w-8 h-8 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#FAF7F2] hover:border-[#1B4D3E]/40 text-[#64748B] hover:text-[#172033] flex items-center justify-center transition-all shadow-2xs cursor-pointer active:scale-95"
                              title="Opsi Aksi"
                              aria-label="Opsi Aksi"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {activeActionMenuId === santri.id && (
                              <div className="absolute right-0 top-full mt-1.5 w-44 rounded-2xl bg-white shadow-xl border border-[#E2EBF4] z-50 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                                <Link
                                  href={`/guru/santri/${santri.id}`}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#1B4D3E] text-left transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#1B4D3E]" />
                                  <span>Profil Lengkap</span>
                                </Link>
                                <Link
                                  href={`/admin/santri/edit?id=${santri.id}&back=${encodeURIComponent("/admin/santri")}`}
                                  onClick={() => setActiveActionMenuId(null)}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#C5A059] text-left transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-[#C5A059]" />
                                  <span>Ubah Data & Foto</span>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveActionMenuId(null);
                                    handleOpenDeleteSingle(santri);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 text-left transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                  <span>Hapus Santri</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              totalItems={filteredSantri.length}
              itemsPerPage={PAGE_SIZE}
              itemName="santri"
            />
          </div>
        )}
      </div>

      <DeleteModal
        isOpen={deleteModalState.isOpen}
        onClose={() => setDeleteModalState({ isOpen: false, ids: [] })}
        onConfirm={handleConfirmDelete}
        count={deleteModalState.count}
        message={
          deleteModalState.count === 1 && deleteModalState.name
            ? `Hapus data santri ${deleteModalState.name} beserta seluruh riwayatnya?`
            : undefined
        }
        isLoading={deleteModalState.isLoading}
      />
    </RoleShell>
  );
}
