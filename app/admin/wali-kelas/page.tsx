"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  UserCheck,
  UserPlus,
  Users,
  Plus,
  Edit2,
  Search,
  Share2,
  X,
  LayoutGrid,
  List,
  GraduationCap,
  Award,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ExternalLink,
  Building2,
  MoreVertical,
  SlidersHorizontal,
  Eye,
  ChevronDown,
  Trash2,
  Check
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { UserProfile, Santri } from "@/lib/mock-data";
import { RoleShell } from "@/components/RoleShell";
import { Card, CardSub } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import { ShareModal } from "@/components/ShareModal";
import { DeleteModal } from "@/components/ui/DeleteModal";

export default function AdminWaliKelasPage() {
  const {
    userList,
    guruList,
    kelasList,
    classList,
    santriList,
    penilaianList,
    updateUser,
    updateClass,
    deleteUser,
    deleteUserBulk,
    showToast
  } = useMizan();

  const [selectedGender, setSelectedGender] = useState<"ALL" | "Putra" | "Putri">("ALL");
  const [selectedRole, setSelectedRole] = useState<
    "ALL" | "WALI_UTAMA" | "PENDAMPING" | "ASISTEN" | "PENGASUHAN"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 20;

  const [isBulkDeleteMode, setIsBulkDeleteMode] = useState(false);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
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

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [selectedTeacherToShare, setSelectedTeacherToShare] = useState<UserProfile | null>(null);

  const [visibleColumns, setVisibleColumns] = useState({
    no: true,
    teacher: true,
    gender: true,
    role: true,
    class: true,
    studentsCount: true,
    score: true,
    status: true,
    action: true
  });
  const [isColumnDropdownOpen, setIsColumnDropdownOpen] = useState(false);
  const columnDropdownRef = React.useRef<HTMLDivElement>(null);

  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);
  const actionMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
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

  const allPembina = useMemo(() => {
    return userList.filter((u) => (u.role === "GURU" || u.role === "PENGASUHAN") && u.isActive !== false);
  }, [userList]);

  const enrichedTeachers = useMemo(() => {
    return allPembina.map((teacher) => {
      const matchClassAsWali = classList.find(
        (c) => c.guruId === teacher.id || c.waliKelas === teacher.name
      );
      const matchClassAsPendamping = classList.find(
        (c) => c.pendampingId === teacher.id || c.pendampingWali === teacher.name
      );
      const matchClassAsAsisten = classList.find(
        (c) => c.asistenWali && c.asistenWali.includes(teacher.name)
      );

      let roleInClass: "Wali Kelas Utama" | "Wali Kelas Pendamping" | "Asisten Wali Kelas" | "Pembina Asrama" = "Pembina Asrama";
      let assignedClass = teacher.assignedClass?.toUpperCase() || "";

      if (matchClassAsWali) {
        roleInClass = "Wali Kelas Utama";
        assignedClass = matchClassAsWali.name;
      } else if (matchClassAsPendamping) {
        roleInClass = "Wali Kelas Pendamping";
        assignedClass = matchClassAsPendamping.name;
      } else if (matchClassAsAsisten) {
        roleInClass = "Asisten Wali Kelas";
        assignedClass = matchClassAsAsisten.name;
      }

      const students = santriList.filter((s) => s.class.toUpperCase() === assignedClass);
      const avgScore =
        students.length > 0
          ? students.reduce((acc, s) => acc + s.currentScore, 0) / students.length
          : 70.0;

      const reportsToday = penilaianList.filter(
        (p) => p.guruId === teacher.id || p.guruName === teacher.name
      ).length;

      return {
        ...teacher,
        roleInClass,
        assignedClass,
        studentsCount: students.length,
        avgScore,
        reportsToday,
        studentsSample: students.slice(0, 5),
        status: reportsToday > 0 ? "Aktif" : "-"
      };
    });
  }, [allPembina, classList, santriList, penilaianList]);

  const filteredTeachers = useMemo(() => {
    return enrichedTeachers.filter((t) => {
      const matchGender = selectedGender === "ALL" || t.gender === selectedGender;
      let matchRole = true;
      if (selectedRole === "WALI_UTAMA") {
        matchRole = t.roleInClass === "Wali Kelas Utama";
      } else if (selectedRole === "PENDAMPING") {
        matchRole = t.roleInClass === "Wali Kelas Pendamping";
      } else if (selectedRole === "ASISTEN") {
        matchRole = t.roleInClass === "Asisten Wali Kelas";
      } else if (selectedRole === "PENGASUHAN") {
        matchRole = t.role === "PENGASUHAN";
      }
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        (t.username ? t.username.toLowerCase().includes(q) : false) ||
        t.assignedClass.toLowerCase().includes(q) ||
        t.roleInClass.toLowerCase().includes(q);
      return matchGender && matchRole && matchSearch;
    });
  }, [enrichedTeachers, selectedGender, selectedRole, searchQuery]);

  const totalPages = Math.ceil(filteredTeachers.length / PAGE_SIZE) || 1;

  const paginatedTeachers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTeachers.slice(start, start + PAGE_SIZE);
  }, [filteredTeachers, currentPage]);

  const assignedClassesCount = useMemo(() => {
    return new Set(allPembina.map((t) => t.assignedClass).filter(Boolean)).size;
  }, [allPembina]);

  const toggleSelectTeacher = (id: string) => {
    setSelectedTeacherIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllTeachers = () => {
    const pageIds = paginatedTeachers.map((t) => t.id);
    const isAllSelected = pageIds.length > 0 && pageIds.every((id) => selectedTeacherIds.includes(id));
    if (isAllSelected) {
      setSelectedTeacherIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedTeacherIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleOpenDeleteBulk = () => {
    if (selectedTeacherIds.length === 0) return;
    setDeleteModalState({
      isOpen: true,
      ids: selectedTeacherIds,
      count: selectedTeacherIds.length
    });
  };

  const handleConfirmDelete = async () => {
    if (deleteModalState.ids.length === 0) return;
    setDeleteModalState((prev) => ({ ...prev, isLoading: true }));
    try {
      if (deleteModalState.ids.length === 1) {
        await deleteUser(deleteModalState.ids[0]);
      } else {
        await deleteUserBulk(deleteModalState.ids);
      }
      setSelectedTeacherIds((prev) => prev.filter((id) => !deleteModalState.ids.includes(id)));
      setIsBulkDeleteMode(false);
      setDeleteModalState({ isOpen: false, ids: [] });
    } finally {
      setDeleteModalState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  return (
    <RoleShell>
      <div className="w-full space-y-4 overflow-x-hidden pt-1 pb-36">
        <div className="mizan-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E2E8F0]">
          <div>
            <h1 className="text-lg sm:text-2xl font-serif font-black text-[#172033] tracking-tight">
              Data Wali Kelas & Guru Pembina
            </h1>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Daftar penanggung jawab kelas santri serta sarana publikasi statistik ke khalayak publik
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Link
              href="/admin/users/tambah?role=GURU&returnUrl=/admin/wali-kelas"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D4C9B5] text-[#1B4D3E] hover:bg-[#FAF7EE] text-xs font-bold shadow-xs transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Tambah Pembina</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setSelectedTeacherToShare(null);
                setIsShareModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D4C9B5] text-[#1C2826] hover:bg-[#FAF7F2] text-xs font-bold shadow-xs transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Bagikan</span>
            </button>

            <Link
              href="/admin/wali-kelas/tugaskan"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl mizan-btn-primary text-xs font-bold shadow-xs cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Tugaskan</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <CardSub className="p-3 text-center bg-white">
            <span className="text-[10px] text-[#64748B] font-bold uppercase block tracking-wider">
              Total Pembina
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-[#172033] mt-0.5 block">
              {allPembina.length}
            </span>
            <span className="text-[10px] text-[#94A3B8] block mt-0.5">Asatidz & Ustadzah</span>
          </CardSub>

          <CardSub className="p-3 text-center bg-white">
            <span className="text-[10px] text-[#64748B] font-bold uppercase block tracking-wider">
              Aktif Hari Ini
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-[#065F46] mt-0.5 block">
              {enrichedTeachers.filter((t) => t.reportsToday > 0).length}
            </span>
            <span className="text-[10px] text-[#065F46] block mt-0.5 font-bold">Input Laporan</span>
          </CardSub>

          <CardSub className="p-3 text-center bg-white">
            <span className="text-[10px] text-[#64748B] font-bold uppercase block tracking-wider">
              Belum Aktif
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-[#64748B] mt-0.5 block">
              {enrichedTeachers.filter((t) => t.reportsToday === 0).length}
            </span>
            <span className="text-[10px] text-[#94A3B8] block mt-0.5">Menunggu Laporan</span>
          </CardSub>

          <CardSub className="p-3 text-center bg-white">
            <span className="text-[10px] text-[#64748B] font-bold uppercase block tracking-wider">
              Pembina L
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-[#065F46] mt-0.5 block">
              {allPembina.filter((t) => t.gender === "Putra").length}
            </span>
            <span className="text-[10px] text-[#94A3B8] block mt-0.5">Ustadz</span>
          </CardSub>

          <CardSub className="p-3 text-center bg-white">
            <span className="text-[10px] text-[#64748B] font-bold uppercase block tracking-wider">
              Pembina P
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-[#A8833E] mt-0.5 block">
              {allPembina.filter((t) => t.gender === "Putri").length}
            </span>
            <span className="text-[10px] text-[#94A3B8] block mt-0.5">Ustadzah</span>
          </CardSub>

          <CardSub className="p-3 text-center bg-white">
            <span className="text-[10px] text-[#64748B] font-bold uppercase block tracking-wider">
              Kelas Terisi
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono text-[#1B4D3E] mt-0.5 block">
              {assignedClassesCount} / {kelasList.length}
            </span>
            <span className="text-[10px] text-[#94A3B8] block mt-0.5">Ruang Terbina</span>
          </CardSub>
        </div>

        <div className="bg-white rounded-3xl p-3.5 sm:p-4 border border-[#E2E8F0] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#EEF2F6] text-xs font-bold">
                {(["ALL", "Putra", "Putri"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setSelectedGender(g);
                      setCurrentPage(1);
                    }}
                    className={`py-1.5 px-3 rounded-xl transition-all text-center cursor-pointer ${
                      selectedGender === g
                        ? "bg-white text-[#1B4D3E] shadow-xs"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    {g === "ALL" ? "Semua" : g === "Putra" ? "L" : "P"}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#EEF2F6] text-xs font-bold flex-wrap">
                {(
                  [
                    { id: "ALL", label: "Semua Peran" },
                    { id: "WALI_UTAMA", label: "Wali Utama" },
                    { id: "PENDAMPING", label: "Pendamping" },
                    { id: "ASISTEN", label: "Asisten Wali" },
                    { id: "PENGASUHAN", label: "Pengasuhan BK" }
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRole(r.id);
                      setCurrentPage(1);
                    }}
                    className={`py-1.5 px-3 rounded-xl transition-all text-center ${
                      selectedRole === r.id
                        ? "bg-[#1B4D3E] text-white shadow-xs"
                        : "text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari wali kelas, username, kelas..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#172033] focus:outline-none focus:border-[#1B4D3E]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EEF2F6] text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded-lg transition-all ${
                    viewMode === "grid"
                      ? "bg-white text-[#1B4D3E] shadow-xs"
                      : "text-[#64748B] hover:text-[#172033]"
                  }`}
                  title="Tampilan Grid"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`p-1.5 rounded-lg transition-all ${
                    viewMode === "table"
                      ? "bg-white text-[#1B4D3E] shadow-xs"
                      : "text-[#64748B] hover:text-[#172033]"
                  }`}
                  title="Tampilan Tabel"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              <div className="relative shrink-0" ref={columnDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsColumnDropdownOpen(!isColumnDropdownOpen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#172033] text-xs font-bold hover:bg-[#FAF7EE] transition-colors shadow-2xs cursor-pointer"
                  title="Pilih kolom yang ditampilkan"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#A8833E]" />
                  <span>Kolom</span>
                  <ChevronDown className={`w-3 h-3 text-[#64748B] transition-transform ${isColumnDropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {isColumnDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-white shadow-xl border border-[#E2EBF4] z-50 p-2 space-y-1 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-2 py-1 border-b border-[#F1F5F9] text-[11px] font-bold text-[#64748B]">
                      Kolom Ditampilkan
                    </div>
                    {[
                      { key: "no", label: "No" },
                      { key: "teacher", label: "Wali & Foto" },
                      { key: "gender", label: "Gender" },
                      { key: "role", label: "Peran" },
                      { key: "class", label: "Kelas Binaan" },
                      { key: "studentsCount", label: "Jumlah Santri" },
                      { key: "score", label: "Rata-rata Skor" },
                      { key: "status", label: "Status Lapor" },
                      { key: "action", label: "Menu Aksi" }
                    ].map((col) => {
                      const isChecked = visibleColumns[col.key as keyof typeof visibleColumns];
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
                              setVisibleColumns((prev) => ({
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
        </div>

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
                  onClick={handleSelectAllTeachers}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                    paginatedTeachers.length > 0 && paginatedTeachers.every((t) => selectedTeacherIds.includes(t.id))
                      ? "bg-[#1B4D3E] text-white border-[#1B4D3E]"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{paginatedTeachers.length > 0 && paginatedTeachers.every((t) => selectedTeacherIds.includes(t.id)) ? "Batal Semua" : "Pilih Semua"}</span>
                </button>
                {selectedTeacherIds.length > 0 && (
                  <span className="text-xs text-[#64748B] font-medium">
                    {selectedTeacherIds.length} terpilih
                  </span>
                )}
                {selectedTeacherIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleOpenDeleteBulk}
                    className="px-3.5 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus ({selectedTeacherIds.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsBulkDeleteMode(false);
                    setSelectedTeacherIds([]);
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
        </div>

        {viewMode === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-5">
            {paginatedTeachers.map((teacher) => {
              const defaultAvatar =
                teacher.gender === "Putri"
                  ? "/default-avatar-ustadzah.jpg"
                  : "/default-avatar-ustadz.jpg";
              const teacherPhoto = teacher.avatarUrl || defaultAvatar;

              return (
                <div
                  key={teacher.id}
                  className="group relative rounded-2xl sm:rounded-3xl overflow-hidden bg-white border border-[#E2EBF4] shadow-2xs hover:shadow-2xl hover:border-[#1B4D3E]/40 hover:-translate-y-1.5 transition-all duration-500 flex flex-col justify-between text-left"
                >
                  <Link
                    href={`/admin/wali-kelas/detail?id=${teacher.id}`}
                    className="sheen-wrapper relative w-full aspect-square overflow-hidden bg-[#0E271F] shrink-0 block"
                    title="Lihat detail wali kelas"
                  >
                    {isBulkDeleteMode && (
                      <div
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        className="absolute top-2 left-2 z-10 p-1.5 rounded-xl bg-white/90 backdrop-blur-xs border border-white/60 shadow-xs animate-in fade-in zoom-in-95 duration-150"
                      >
                        <input
                          type="checkbox"
                          checked={selectedTeacherIds.includes(teacher.id)}
                          onChange={() => toggleSelectTeacher(teacher.id)}
                          className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E] cursor-pointer"
                        />
                      </div>
                    )}
                    <img
                      src={teacherPhoto}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src !== defaultAvatar && !target.src.endsWith(defaultAvatar)) {
                          target.src = defaultAvatar;
                        }
                      }}
                      alt={teacher.name}
                      className="w-full h-full object-cover object-top group-hover:scale-108 transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-10 sm:h-14 bg-gradient-to-t from-white via-white/50 to-transparent pointer-events-none" />
                  </Link>

                  <div className="p-2.5 sm:p-4 flex flex-col justify-between flex-1 bg-white space-y-2.5">
                    <div className="space-y-1 sm:space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        {teacher.assignedClass ? (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-mono font-black bg-[#1B4D3E]/10 text-[#1B4D3E] border border-[#1B4D3E]/20 whitespace-nowrap">
                            {teacher.assignedClass}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-mono font-bold bg-slate-100 text-slate-400 border border-slate-200 whitespace-nowrap">
                            -
                          </span>
                        )}
                        <span
                          className={`px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-full text-[9px] sm:text-[10px] font-bold border shrink-0 ${
                            teacher.gender === "Putra"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : "bg-[#FAF7EE] text-[#A8833E] border-[#C5A059]/40"
                          }`}
                        >
                          {teacher.gender === "Putra" ? "L" : "P"}
                        </span>
                      </div>

                      <div>
                        <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-widest text-[#C5A059] block truncate">
                          {teacher.roleInClass}
                        </span>
                        <h4 className="text-xs sm:text-sm font-black text-[#172033] group-hover:text-[#1B4D3E] transition-colors truncate mt-0.5">
                          {teacher.name}
                        </h4>
                        <p className="text-[10px] sm:text-xs text-[#64748B] flex items-center gap-1 pt-0.5 truncate">
                          <Building2 className="w-3 h-3 text-[#C5A059] shrink-0" />
                          <span>{teacher.studentsCount} Santri Binaan</span>
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E2EBF4] flex items-center justify-between text-[10px] sm:text-xs">
                      <span className="text-[#64748B] font-medium">Rata-Rata</span>
                      <span className="font-mono font-bold text-[#1B4D3E] bg-[#ECFDF5] border border-[#A7F3D0] px-1.5 sm:px-2 py-0.5 rounded-lg shadow-2xs">
                        {teacher.avgScore.toFixed(2).replace(".", ",")}
                      </span>
                    </div>

                    <div
                      className="grid grid-cols-3 gap-1 pt-0.5 sm:pt-1"
                    >
                      <Link
                        href={`/admin/wali-kelas/detail?id=${teacher.id}`}
                        className="py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#1B4D3E] text-white hover:bg-[#153e32] text-[10px] sm:text-xs font-bold text-center transition-all shadow-2xs active:scale-95 cursor-pointer truncate flex items-center justify-center"
                      >
                        Detail
                      </Link>
                      <Link
                        href={`/admin/users/edit?id=${teacher.id}&back=${encodeURIComponent("/admin/wali-kelas")}`}
                        className="py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#FAF7EE] text-[#A8833E] hover:bg-[#F3EBD8] border border-[#C5A059]/40 text-[10px] sm:text-xs font-bold text-center transition-all shadow-2xs active:scale-95 cursor-pointer truncate flex items-center justify-center"
                      >
                        Ubah
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTeacherToShare(teacher);
                          setIsShareModalOpen(true);
                        }}
                        className="py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 text-[10px] sm:text-xs font-bold text-center transition-all shadow-2xs active:scale-95 cursor-pointer truncate"
                      >
                        Bagikan
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#E2E8F0] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] font-semibold text-[11px]">
                    {isBulkDeleteMode && (
                      <th className="py-3.5 px-3.5 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={paginatedTeachers.length > 0 && paginatedTeachers.every((t) => selectedTeacherIds.includes(t.id))}
                          onChange={handleSelectAllTeachers}
                          className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E] cursor-pointer"
                        />
                      </th>
                    )}
                    {visibleColumns.no && <th className="py-3.5 px-3.5">No</th>}
                    {visibleColumns.teacher && <th className="py-3.5 px-3.5">Wali Kelas / Pembina</th>}
                    {visibleColumns.gender && <th className="py-3.5 px-3.5">Gender</th>}
                    {visibleColumns.role && <th className="py-3.5 px-3.5">Peran</th>}
                    {visibleColumns.class && <th className="py-3.5 px-3.5">Kelas Binaan</th>}
                    {visibleColumns.studentsCount && (
                      <th className="py-3.5 px-3.5 text-center">Jumlah Santri</th>
                    )}
                    {visibleColumns.score && (
                      <th className="py-3.5 px-3.5 text-center">Rata-rata Skor</th>
                    )}
                    {visibleColumns.status && (
                      <th className="py-3.5 px-3.5 text-center">Status</th>
                    )}
                    {visibleColumns.action && (
                      <th className="py-3.5 px-3.5 text-right">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {paginatedTeachers.map((teacher, idx) => {
                    const rowNumber = (currentPage - 1) * PAGE_SIZE + idx + 1;
                    const defaultAvatar =
                      teacher.gender === "Putri"
                        ? "/default-avatar-ustadzah.jpg"
                        : "/default-avatar-ustadz.jpg";
                    const teacherPhoto = teacher.avatarUrl || defaultAvatar;

                    return (
                      <tr key={teacher.id} className="hover:bg-[#F8FAFC] transition-colors">
                        {isBulkDeleteMode && (
                          <td className="py-3 px-3.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedTeacherIds.includes(teacher.id)}
                              onChange={() => toggleSelectTeacher(teacher.id)}
                              className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E] cursor-pointer"
                            />
                          </td>
                        )}
                        {visibleColumns.no && (
                          <td className="py-3 px-3.5 font-mono text-[#94A3B8] text-xs">
                            {rowNumber}
                          </td>
                        )}

                        {visibleColumns.teacher && (
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-3">
                              <Link
                                href={`/admin/wali-kelas/detail?id=${teacher.id}`}
                                className="group/avatar relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#FAF7EE] shadow-2xs shrink-0 hover:scale-105 hover:ring-2 hover:ring-[#1B4D3E] transition-all block"
                                title="Lihat detail wali kelas"
                              >
                                <img
                                  src={teacherPhoto}
                                  alt={teacher.name}
                                  onError={(e) => {
                                    const target = e.currentTarget;
                                    if (target.src !== defaultAvatar && !target.src.endsWith(defaultAvatar)) {
                                      target.src = defaultAvatar;
                                    }
                                  }}
                                  className="w-full h-full object-cover object-top"
                                />
                              </Link>
                              <div className="min-w-0">
                                <Link
                                  href={`/admin/wali-kelas/detail?id=${teacher.id}`}
                                  className="font-bold text-[#172033] text-xs sm:text-sm truncate hover:text-[#1B4D3E] block"
                                >
                                  {teacher.name}
                                </Link>
                                <p className="text-[10px] text-[#94A3B8] font-mono truncate">
                                  @{teacher.username || teacher.id}
                                </p>
                              </div>
                            </div>
                          </td>
                        )}

                        {visibleColumns.gender && (
                          <td className="py-3 px-3.5">
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                                teacher.gender === "Putra"
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : "bg-[#FAF7EE] text-[#A8833E] border-[#C5A059]/40"
                              }`}
                            >
                              {teacher.gender === "Putra" ? "L" : "P"}
                            </span>
                          </td>
                        )}

                        {visibleColumns.role && (
                          <td className="py-3 px-3.5 text-[#475569] text-xs">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                teacher.roleInClass === "Wali Kelas Utama"
                                  ? "bg-[#1B4D3E]/10 text-[#1B4D3E] border border-[#1B4D3E]/20"
                                  : teacher.roleInClass === "Wali Kelas Pendamping"
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : teacher.roleInClass === "Asisten Wali Kelas"
                                  ? "bg-blue-50 text-blue-800 border border-blue-200"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                              }`}
                            >
                              {teacher.roleInClass}
                            </span>
                          </td>
                        )}

                        {visibleColumns.class && (
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            {teacher.assignedClass ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg font-mono font-bold text-xs bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] shadow-2xs">
                                {teacher.assignedClass}
                              </span>
                            ) : (
                              <span className="text-xs text-[#94A3B8] font-mono font-bold">
                                -
                              </span>
                            )}
                          </td>
                        )}

                        {visibleColumns.studentsCount && (
                          <td className="py-3 px-3.5 text-center font-mono font-bold text-[#172033] text-xs">
                            {teacher.studentsCount}
                          </td>
                        )}

                        {visibleColumns.score && (
                          <td className="py-3 px-3.5 text-center font-mono font-bold text-[#1B4D3E] text-xs">
                            {teacher.avgScore.toFixed(3).replace(".", ",")}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="py-3 px-3.5 text-center whitespace-nowrap">
                            {teacher.reportsToday > 0 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="text-xs font-mono font-bold text-[#94A3B8]">
                                -
                              </span>
                            )}
                          </td>
                        )}

                        {visibleColumns.action && (
                          <td className="py-3 px-3.5 text-right">
                            <div
                              className="relative inline-block text-left"
                              ref={activeActionMenuId === teacher.id ? actionMenuRef : null}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveActionMenuId(
                                    activeActionMenuId === teacher.id ? null : teacher.id
                                  );
                                }}
                                className="w-8 h-8 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#FAF7F2] hover:border-[#1B4D3E]/40 text-[#64748B] hover:text-[#172033] flex items-center justify-center transition-all shadow-2xs cursor-pointer active:scale-95"
                                title="Opsi Aksi"
                                aria-label="Opsi Aksi"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {activeActionMenuId === teacher.id && (
                                <div className="absolute right-0 top-full mt-1.5 w-44 rounded-2xl bg-white shadow-xl border border-[#E2EBF4] z-50 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                                  <Link
                                    href={`/admin/wali-kelas/detail?id=${teacher.id}`}
                                    onClick={() => setActiveActionMenuId(null)}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#1B4D3E] text-left transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-[#1B4D3E]" />
                                    <span>Detail Lengkap</span>
                                  </Link>
                                  <Link
                                    href={`/admin/users/edit?id=${teacher.id}&back=${encodeURIComponent("/admin/wali-kelas")}`}
                                    onClick={() => setActiveActionMenuId(null)}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#065F46] text-left transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-[#065F46]" />
                                    <span>Ubah & Foto</span>
                                  </Link>
                                  <Link
                                    href={`/admin/wali-kelas/tugaskan?teacherId=${teacher.id}`}
                                    onClick={() => setActiveActionMenuId(null)}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#C5A059] text-left transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-[#C5A059]" />
                                    <span>Tugaskan Kelas</span>
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveActionMenuId(null);
                                      setSelectedTeacherToShare(teacher);
                                      setIsShareModalOpen(true);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#172033] hover:bg-[#FAF7EE] hover:text-[#2563EB] text-left transition-colors cursor-pointer"
                                  >
                                    <Share2 className="w-3.5 h-3.5 text-[#2563EB]" />
                                    <span>Bagikan Statistik</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {filteredTeachers.length === 0 && (
          <div className="p-12 text-center text-xs text-[#94A3B8] bg-white rounded-3xl border border-[#E2E8F0]">
            Tidak ada data wali kelas atau pembina yang sesuai dengan kriteria filter.
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={filteredTeachers.length}
          itemsPerPage={PAGE_SIZE}
          itemName="wali kelas"
        />

        <ShareModal
          isOpen={isShareModalOpen}
          onClose={() => {
            setIsShareModalOpen(false);
            setSelectedTeacherToShare(null);
          }}
          initialType={selectedTeacherToShare ? "USTADZ" : "SHOLAT"}
          targetUstadz={selectedTeacherToShare || undefined}
        />

        <DeleteModal
          isOpen={deleteModalState.isOpen}
          onClose={() => setDeleteModalState({ isOpen: false, ids: [] })}
          onConfirm={handleConfirmDelete}
          title="Hapus Akun Pembina"
          message={`Apakah Anda yakin ingin menghapus ${deleteModalState.count || deleteModalState.ids.length} akun pembina terpilih? Tindakan ini tidak dapat dibatalkan.`}
          isLoading={deleteModalState.isLoading}
        />
      </div>
    </RoleShell>
  );
}
