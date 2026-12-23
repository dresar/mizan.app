"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarCheck,
  PenTool,
  Clock,
  User,
  Users,
  Sliders,
  Settings,
  Building2,
  GraduationCap,
  UserCheck,
  Award,
  FileText,
  MessageSquarePlus,
  Bell,
  HeartPulse,
  Ticket,
  BookOpen,
  BookMarked,
  ShieldCheck,
  Activity,
  Sparkles,
  LogOut,
  X,
  TrendingUp,
  CloudUpload
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Avatar } from "@/components/ui/Avatar";

const SIDEBAR_SCROLL_KEY = "mizan_sidebar_nav_scroll";
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
let cachedDesktopScrollTop = 0;
let cachedMobileScrollTop = 0;

function getSavedScrollTop(isMobile: boolean): number {
  const mem = isMobile ? cachedMobileScrollTop : cachedDesktopScrollTop;
  if (mem > 0) return mem;
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.sessionStorage.getItem(`${SIDEBAR_SCROLL_KEY}_${isMobile ? "m" : "d"}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveScrollTop(val: number, isMobile: boolean) {
  if (isMobile) {
    cachedMobileScrollTop = val;
  } else {
    cachedDesktopScrollTop = val;
  }
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(`${SIDEBAR_SCROLL_KEY}_${isMobile ? "m" : "d"}`, String(val));
    } catch {
      void 0;
    }
  }
}

export function Sidebar() {
  const pathname = usePathname();
  const {
    activeRole,
    currentUser,
    isMobileNavOpen,
    setIsMobileNavOpen,
    settings,
    logoutUser,
    pendingSyncCount,
    failedSyncCount
  } = useMizan();
  const appLogo = settings?.appLogoUrl || "/logo.png";
  const desktopNavRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const totalQueuedSync = pendingSyncCount + failedSyncCount;

  useIsomorphicLayoutEffect(() => {
    const nav = desktopNavRef.current;
    if (!nav) return;
    const saved = getSavedScrollTop(false);
    if (saved > 0) {
      nav.scrollTop = saved;
    }
    const activeEl = nav.querySelector<HTMLElement>('[data-active="true"]');
    if (activeEl) {
      const navRect = nav.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      if (elRect.top < navRect.top || elRect.bottom > navRect.bottom) {
        activeEl.scrollIntoView({ block: "nearest" });
        saveScrollTop(nav.scrollTop, false);
      }
    }
  }, [pathname, activeRole]);

  useIsomorphicLayoutEffect(() => {
    if (!isMobileNavOpen) return;
    const nav = mobileNavRef.current;
    if (!nav) return;
    const saved = getSavedScrollTop(true);
    if (saved > 0) {
      nav.scrollTop = saved;
    }
    const activeEl = nav.querySelector<HTMLElement>('[data-active="true"]');
    if (activeEl) {
      const navRect = nav.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      if (elRect.top < navRect.top || elRect.bottom > navRect.bottom) {
        activeEl.scrollIntoView({ block: "nearest" });
        saveScrollTop(nav.scrollTop, true);
      }
    }
  }, [isMobileNavOpen, pathname, activeRole]);

  useEffect(() => {
    if (isMobileNavOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileNavOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isMobileNavOpen) {
        setIsMobileNavOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileNavOpen, setIsMobileNavOpen]);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname, setIsMobileNavOpen]);

  const syncDesc = totalQueuedSync > 0 ? `${totalQueuedSync} antrean menunggu kirim` : "Cache PWA & antrean lokal";

  let navItems: { label: string; href: string; icon: React.ReactNode; description: string }[] = [];

  if (activeRole === "SUPER_ADMIN") {
    navItems = [
      { label: "Dashboard", href: "/admin/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, description: "Monitoring santri" },
      { label: "Analitik & EWS", href: "/admin/analitik", icon: <TrendingUp className="w-4 h-4" />, description: "Tren & peringatan dini SP/KMI" },
      { label: "Data Santri", href: "/admin/santri", icon: <Users className="w-4 h-4" />, description: "Rekap santri putra & putri" },
      { label: "Data Kelas", href: "/admin/kelas", icon: <GraduationCap className="w-4 h-4" />, description: "Wali kelas & anggota" },
      { label: "Wali & Pembina", href: "/admin/wali-kelas", icon: <UserCheck className="w-4 h-4" />, description: "Kelola wali & pembina" },
      { label: "Data Absensi", href: "/admin/absensi", icon: <CalendarCheck className="w-4 h-4" />, description: "Rekap log sholat santri" },
      { label: "Rapor Santri", href: "/admin/rapor", icon: <FileText className="w-4 h-4" />, description: "Rapor adab & sholat" },
      { label: "Rekap Kesehatan", href: "/admin/kesehatan", icon: <HeartPulse className="w-4 h-4" />, description: "Poskestren & rawat" },
      { label: "Rekap Perizinan", href: "/admin/perizinan", icon: <Ticket className="w-4 h-4" />, description: "Izin keluar & mudif" },
      { label: "Rekap Tahfidz", href: "/admin/tahfidz", icon: <BookOpen className="w-4 h-4" />, description: "Setoran hafalan santri" },
      { label: "Keaktifan Santri", href: "/bk/keaktifan", icon: <Sparkles className="w-4 h-4" />, description: "Kegiatan & ekstrakurikuler" },
      { label: "Catatan Musyrif", href: "/bk/catatan-musyrif", icon: <FileText className="w-4 h-4" />, description: "Catatan asrama & kamar" },
      { label: "Nilai Materi Rapor", href: "/bk/nilai-materi", icon: <BookMarked className="w-4 h-4" />, description: "Ibadah, Bahasa, Pidato, Pramuka" },
      { label: "Manajemen Akun", href: "/admin/users", icon: <User className="w-4 h-4" />, description: "Semua peran termasuk guru & wali santri" },
      { label: "Master Kategori", href: "/admin/kategori-pelanggaran", icon: <Sliders className="w-4 h-4" />, description: "Hasanah & Sayyi'ah" },
      { label: "Dashboard KMI", href: "/kmi/dashboard", icon: <GraduationCap className="w-4 h-4" />, description: "Pantau akademik & JP KMI" },
      { label: "Analitik KMI", href: "/kmi/analitik", icon: <TrendingUp className="w-4 h-4" />, description: "Tren KBM & risiko ujian" },
      { label: "Absen Sekolah KMI", href: "/kmi/absen", icon: <CalendarCheck className="w-4 h-4" />, description: "Absensi JP KMI Putra/Putri" },
      { label: "Izin Sekolah KMI", href: "/kmi/izin", icon: <Ticket className="w-4 h-4" />, description: "Approval izin & info pondok" },
      { label: "Penilaian KMI", href: "/kmi/penilaian", icon: <Award className="w-4 h-4" />, description: "Prestasi & pelanggaran KMI" },
      { label: "Rekap & Ekspor KMI", href: "/kmi/rekap", icon: <FileText className="w-4 h-4" />, description: "Rekap JP & unduh Excel/PDF" },
      { label: "Kategori KMI", href: "/admin/kmi-kategori", icon: <Sliders className="w-4 h-4" />, description: "Master kategori & libur KMI" },
      { label: "Kurikulum KMI", href: "/admin/kmi-kurikulum", icon: <BookOpen className="w-4 h-4" />, description: "Mapel, jadwal & guru pengampu" },
      { label: "Pengaturan Nilai", href: "/admin/pengaturan-nilai", icon: <Settings className="w-4 h-4" />, description: "Konfigurasi bobot" },
      { label: "Pusat Notifikasi", href: "/admin/notifikasi", icon: <Bell className="w-4 h-4" />, description: "Kelola peringatan & info" },
      { label: "Feedback & Bug", href: "/admin/feedback", icon: <MessageSquarePlus className="w-4 h-4" />, description: "Masukan & analisis bug" },
      { label: "Sinkronisasi Offline", href: "/sinkronisasi", icon: <CloudUpload className="w-4 h-4" />, description: syncDesc },
      { label: "Log Real-Time", href: "/admin/logs", icon: <Activity className="w-4 h-4" />, description: "Audit & log sistem" },
      { label: "Dokumentasi", href: "/admin/dokumentasi", icon: <BookMarked className="w-4 h-4" />, description: "Alur kerja & tanya sistem" },
      { label: "Profil Admin", href: "/admin/profil", icon: <User className="w-4 h-4" />, description: "Data akun & keamanan" }
    ];
  } else if (activeRole === "PENGASUHAN") {
    navItems = [
      { label: "Beranda Pengasuhan", href: "/bk/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, description: "Pusat monitoring BK" },
      { label: "Analitik & EWS", href: "/bk/analitik", icon: <TrendingUp className="w-4 h-4" />, description: "Deteksi dini risiko santri" },
      { label: "Poskestren / Kesehatan", href: "/bk/kesehatan", icon: <HeartPulse className="w-4 h-4" />, description: "Rekam medis santri" },
      { label: "Perizinan & Mudif", href: "/bk/perizinan", icon: <Ticket className="w-4 h-4" />, description: "Approval, mudif & QR gate" },
      { label: "Hafalan & Tahfidz", href: "/bk/tahfidz", icon: <BookOpen className="w-4 h-4" />, description: "Setoran & capaian juz" },
      { label: "Keaktifan Santri", href: "/bk/keaktifan", icon: <Sparkles className="w-4 h-4" />, description: "Kegiatan & ekstrakurikuler" },
      { label: "Catatan Musyrif", href: "/bk/catatan-musyrif", icon: <FileText className="w-4 h-4" />, description: "Catatan asrama & kamar" },
      { label: "Nilai Materi Rapor", href: "/bk/nilai-materi", icon: <BookMarked className="w-4 h-4" />, description: "Ibadah, Bahasa, Pidato, Pramuka" },
      { label: "Penilaian Santri", href: "/bk/penilaian", icon: <Award className="w-4 h-4" />, description: "Catat hasanah & sayyi'ah" },
      { label: "Data Santri", href: "/bk/santri", icon: <GraduationCap className="w-4 h-4" />, description: "Profil & rapor santri" },
      { label: "Absen Sholat", href: "/bk/absen", icon: <CalendarCheck className="w-4 h-4" />, description: "Presensi 7 waktu sholat" },
      { label: "Riwayat & Log", href: "/bk/history", icon: <Clock className="w-4 h-4" />, description: "Catatan sikap & presensi" },
      { label: "Dashboard KMI", href: "/kmi/dashboard", icon: <GraduationCap className="w-4 h-4" />, description: "Monitoring akademik KMI" },
      { label: "Analitik KMI", href: "/kmi/analitik", icon: <TrendingUp className="w-4 h-4" />, description: "Tren & risiko ujian KMI" },
      { label: "Data Santri KMI", href: "/kmi/santri", icon: <Users className="w-4 h-4" />, description: "Kehadiran & pelanggaran KBM" },
      { label: "Rekap KMI", href: "/kmi/rekap", icon: <FileText className="w-4 h-4" />, description: "Rekap kelayakan ujian" },
      { label: "Sinkronisasi Offline", href: "/sinkronisasi", icon: <CloudUpload className="w-4 h-4" />, description: syncDesc },
      { label: "Profil Pengasuhan", href: "/bk/profil", icon: <User className="w-4 h-4" />, description: "Data akun BK" }
    ];
  } else if (activeRole === "KMI") {
    navItems = [
      { label: "Beranda KMI", href: "/kmi/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, description: "Ringkasan skor & hadir KBM" },
      { label: "Analitik & EWS", href: "/kmi/analitik", icon: <TrendingUp className="w-4 h-4" />, description: "Tren KBM & peringatan ujian" },
      { label: "Kurikulum & Jadwal", href: "/kmi/kurikulum", icon: <BookOpen className="w-4 h-4" />, description: "Mapel, jadwal & guru pengampu" },
      { label: "Absen KBM", href: "/kmi/absen", icon: <CalendarCheck className="w-4 h-4" />, description: "Presensi per mapel & jurnal" },
      { label: "Izin Sekolah KMI", href: "/kmi/izin", icon: <Ticket className="w-4 h-4" />, description: "Approval izin KMI mandiri" },
      { label: "Penilaian KMI", href: "/kmi/penilaian", icon: <Award className="w-4 h-4" />, description: "Prestasi & pelanggaran KBM" },
      { label: "Data Santri KMI", href: "/kmi/santri", icon: <Users className="w-4 h-4" />, description: "Skor KMI & syarat ujian" },
      { label: "Rekap & Ekspor", href: "/kmi/rekap", icon: <FileText className="w-4 h-4" />, description: "Kelengkapan ujian, Excel & PDF" },
      { label: "Kategori & Libur", href: "/kmi/kategori", icon: <Sliders className="w-4 h-4" />, description: "Indikator & kalender KMI" },
      { label: "Sinkronisasi Offline", href: "/sinkronisasi", icon: <CloudUpload className="w-4 h-4" />, description: syncDesc },
      { label: "Profil KMI", href: "/kmi/profil", icon: <User className="w-4 h-4" />, description: "Akun bagian kurikulum" }
    ];
  } else if (activeRole === "SATPAM") {
    navItems = [
      { label: "Pos Jaga Gerbang", href: "/satpam", icon: <ShieldCheck className="w-4 h-4" />, description: "Scan QR Izin Santri" },
      { label: "Sinkronisasi Offline", href: "/sinkronisasi", icon: <CloudUpload className="w-4 h-4" />, description: syncDesc }
    ];
  } else {
    navItems = [
      { label: "Beranda Pembina", href: "/guru/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, description: "Ringkasan kelas" },
      { label: "Analitik & EWS", href: "/guru/analitik", icon: <TrendingUp className="w-4 h-4" />, description: "Tren & deteksi dini santri" },
      { label: "Daftar Santri", href: "/guru/santri", icon: <Users className="w-4 h-4" />, description: "Profil & capaian santri" },
      { label: "Input Penilaian", href: "/guru/input-penilaian", icon: <PenTool className="w-4 h-4" />, description: "Pencatatan adab & sikap" },
      { label: "Keaktifan Santri", href: "/bk/keaktifan", icon: <Sparkles className="w-4 h-4" />, description: "Kegiatan & ekstrakurikuler" },
      { label: "Catatan Musyrif", href: "/bk/catatan-musyrif", icon: <FileText className="w-4 h-4" />, description: "Catatan asrama & kamar" },
      { label: "Riwayat Penilaian", href: "/guru/riwayat", icon: <Clock className="w-4 h-4" />, description: "Daftar catatan santri" },
      { label: "Penilaian KMI", href: "/kmi/penilaian", icon: <Award className="w-4 h-4" />, description: "Prestasi & pelanggaran KBM" },
      { label: "Sinkronisasi Offline", href: "/sinkronisasi", icon: <CloudUpload className="w-4 h-4" />, description: syncDesc },
      { label: "Profil Pembina", href: "/guru/profil", icon: <User className="w-4 h-4" />, description: "Data akun & tugas" }
    ];
  }

  const roleLabel =
    activeRole === "SUPER_ADMIN"
      ? "Administrator Pondok"
      : activeRole === "PENGASUHAN"
      ? "Pengasuhan Pondok (BK)"
      : activeRole === "KMI"
      ? "Bagian Kurikulum KMI"
      : activeRole === "SATPAM"
      ? "Petugas Keamanan Gerbang"
      : "Asatidzah / Pembina";

  const roleTitleFallback =
    activeRole === "SUPER_ADMIN"
      ? "Super Admin"
      : activeRole === "PENGASUHAN"
      ? "Pengasuhan BK"
      : activeRole === "KMI"
      ? "Kurikulum KMI"
      : activeRole === "SATPAM"
      ? "Petugas Gerbang"
      : "Wali / Pembina";

  const isNavItemActive = (href: string) => {
    const isDashboard =
      href === "/admin/dashboard" ||
      href === "/guru/dashboard" ||
      href === "/bk/dashboard" ||
      href === "/kmi/dashboard";
    if (isDashboard) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <>
      <aside
        className="hidden md:flex flex-col w-60 shrink-0 sticky top-14 self-start h-[calc(100dvh-3.5rem)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-r border-[#E2EBF4] dark:border-slate-800 p-3 overflow-hidden select-none z-30 transition-colors duration-200"
        aria-label="Sidebar Menu"
      >
        <div className="shrink-0 p-3 mb-2.5 rounded-2xl border border-[#E2EBF4] dark:border-slate-700/70 bg-[#FAF7EE]/85 dark:bg-slate-800/80 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#A8833E]">
            <Building2 className="w-3.5 h-3.5 text-[#A8833E] shrink-0" />
            <span className="truncate">{roleLabel}</span>
          </div>
          <p className="text-xs font-bold text-[#172033] dark:text-slate-100 mt-0.5 truncate">
            {currentUser?.name || "Akun"}
          </p>
          <span className="inline-block text-[10px] text-[#64748B] dark:text-slate-400 font-medium truncate max-w-full">
            {currentUser?.roleTitle || roleTitleFallback}
          </span>
        </div>

        <nav
          ref={desktopNavRef}
          onScroll={(e) => saveScrollTop(e.currentTarget.scrollTop, false)}
          className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1"
          aria-label="Navigasi Menu Utama"
        >
          {navItems.map((item) => {
            const isActive = isNavItemActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                data-active={isActive ? "true" : "false"}
                onClick={() => {
                  if (desktopNavRef.current) {
                    saveScrollTop(desktopNavRef.current.scrollTop, false);
                  }
                }}
                className={`shrink-0 flex items-center gap-3 px-3 py-2 rounded-2xl transition-all duration-150 active:scale-[0.98] text-xs ${
                  isActive
                    ? "bg-[#1B4D3E] text-white font-bold shadow-sm"
                    : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100 hover:bg-[#FAF7F2] dark:hover:bg-slate-800/60 font-semibold"
                }`}
              >
                <div className={`shrink-0 ${isActive ? "text-[#C5A059]" : "text-[#64748B] dark:text-slate-400"}`}>
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block truncate">{item.label}</span>
                  <span
                    className={`block text-[10px] truncate ${
                      isActive ? "text-emerald-100" : "text-[#94A3B8] dark:text-slate-500"
                    }`}
                  >
                    {item.description}
                  </span>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 pt-2.5 mt-2 border-t border-[#E2EBF4] dark:border-slate-800">
          <button
            type="button"
            onClick={logoutUser}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>Keluar Aplikasi</span>
          </button>
        </div>
      </aside>

      {isMobileNavOpen && (
        <div className="fixed inset-0 z-[60] md:hidden flex">
          <div
            onClick={() => setIsMobileNavOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
            aria-hidden="true"
          />

          <div className="relative w-[285px] max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col p-4 border-r border-[#E2EBF4] dark:border-slate-800 z-10 overflow-hidden">
            <div className="shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-[#E2EBF4] dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#1B4D3E] p-1 flex items-center justify-center overflow-hidden">
                  <Image src={appLogo} alt="Mizan Logo" width={32} height={32} className="w-full h-full object-contain" unoptimized />
                </div>
                <div>
                  <span className="font-serif font-black tracking-wide text-[#1B4D3E] dark:text-emerald-400 text-base block leading-none">
                    MIZAN
                  </span>
                  <span className="text-[10px] font-bold text-[#A8833E] mt-0.5 block">
                    {roleTitleFallback}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsMobileNavOpen(false)}
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100 transition-colors cursor-pointer"
                aria-label="Tutup Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="shrink-0 p-3 mb-2.5 rounded-2xl bg-[#FAF7EE] dark:bg-slate-800/80 border border-[#C5A059]/25 dark:border-slate-700">
              <div className="flex items-center gap-2.5">
                <Avatar
                  src={currentUser?.avatarUrl}
                  initials={currentUser?.avatarInitials || "AD"}
                  size="sm"
                  variant="primary"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">
                    {currentUser?.name || "Akun"}
                  </p>
                  <span className="inline-block text-[10px] text-[#A8833E] font-bold truncate max-w-full">
                    {roleLabel}
                  </span>
                </div>
              </div>
            </div>

            <nav
              ref={mobileNavRef}
              onScroll={(e) => saveScrollTop(e.currentTarget.scrollTop, true)}
              className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-1"
              aria-label="Navigasi Menu Mobile"
            >
              {navItems.map((item) => {
                const isActive = isNavItemActive(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    data-active={isActive ? "true" : "false"}
                    onClick={() => {
                      if (mobileNavRef.current) {
                        saveScrollTop(mobileNavRef.current.scrollTop, true);
                      }
                      setIsMobileNavOpen(false);
                    }}
                    className={`shrink-0 flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-all duration-150 active:scale-[0.98] text-xs ${
                      isActive
                        ? "bg-[#1B4D3E] text-white font-bold shadow-sm"
                        : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100 hover:bg-[#FAF7F2] dark:hover:bg-slate-800/60 font-semibold"
                    }`}
                  >
                    <div className={`shrink-0 ${isActive ? "text-[#C5A059]" : "text-[#64748B] dark:text-slate-400"}`}>
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate">{item.label}</span>
                      <span
                        className={`block text-[10px] truncate ${
                          isActive ? "text-emerald-100" : "text-[#94A3B8] dark:text-slate-500"
                        }`}
                      >
                        {item.description}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </nav>

            <div className="shrink-0 pt-3 border-t border-[#E2EBF4] dark:border-slate-800 mt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileNavOpen(false);
                  logoutUser();
                }}
                className="w-full py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Keluar Aplikasi</span>
              </button>
              <button
                type="button"
                onClick={() => setIsMobileNavOpen(false)}
                className="w-full py-2.5 rounded-2xl bg-[#FAF7EE] dark:bg-slate-800 text-[#172033] dark:text-slate-100 hover:bg-[#FAF7EE]/80 dark:hover:bg-slate-700 border border-[#D4C9B5] dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
