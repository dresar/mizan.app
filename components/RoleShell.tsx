"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { WifiOff, RefreshCw, CloudUpload } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { BottomNav } from "@/components/BottomNav";
import { ToastContainer } from "@/components/ui/Toast";
import { AnnouncementPopup } from "@/components/AnnouncementPopup";
import { PageTransition } from "@/components/PageTransition";

interface RoleShellProps {
  children: React.ReactNode;
}

const KMI_GURU_ROUTES = ["/kmi/penilaian"];
const KMI_PENGASUHAN_ROUTES = ["/kmi/dashboard", "/kmi/santri", "/kmi/rekap", "/kmi/analitik"];

function matchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(route + "/");
}

export function RoleShell({ children }: RoleShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    currentUser,
    activeRole,
    isAuthenticated,
    isAuthLoading,
    isOnline,
    pendingSyncCount,
    failedSyncCount,
    isSyncingQueue,
    syncOfflineQueue
  } = useMizan();

  useEffect(() => {
    if (isAuthLoading) return;

    if (!isAuthenticated || !currentUser?.id || !activeRole) {
      router.replace("/login");
      return;
    }

    if (matchesRoute(pathname, "/sinkronisasi")) {
      return;
    }

    if (activeRole === "SATPAM") {
      if (!pathname.startsWith("/satpam")) {
        router.replace("/satpam");
      }
      return;
    }

    if (activeRole === "KMI") {
      if (!pathname.startsWith("/kmi")) {
        router.replace("/kmi/dashboard");
      }
      return;
    }

    if (pathname.startsWith("/satpam")) {
      if (activeRole !== "SUPER_ADMIN" && activeRole !== "PENGASUHAN") {
        router.replace("/login");
      }
      return;
    }

    if (pathname.startsWith("/kmi")) {
      const allowedGuru = KMI_GURU_ROUTES.some((r) => matchesRoute(pathname, r));
      const allowedPengasuhan = KMI_PENGASUHAN_ROUTES.some((r) => matchesRoute(pathname, r));
      if (
        activeRole === "SUPER_ADMIN" ||
        (activeRole === "GURU" && allowedGuru) ||
        (activeRole === "PENGASUHAN" && allowedPengasuhan)
      ) {
        return;
      }
      if (activeRole === "PENGASUHAN") {
        router.replace("/bk/dashboard");
      } else if (activeRole === "ORTU") {
        router.replace("/ortu/dashboard");
      } else {
        router.replace("/guru/dashboard");
      }
      return;
    }

    if (pathname.startsWith("/admin")) {
      if (activeRole !== "SUPER_ADMIN") {
        if (activeRole === "PENGASUHAN") {
          router.replace("/bk/dashboard");
        } else if (activeRole === "ORTU") {
          router.replace("/ortu/dashboard");
        } else {
          router.replace("/guru/dashboard");
        }
      }
    } else if (pathname.startsWith("/bk")) {
      if (pathname.startsWith("/bk/keaktifan") || pathname.startsWith("/bk/catatan-musyrif")) {
        if (activeRole !== "SUPER_ADMIN" && activeRole !== "PENGASUHAN" && activeRole !== "GURU") {
          router.replace("/login");
        }
      } else if (
        pathname === "/bk/nilai-materi" ||
        pathname === "/bk/analitik" ||
        pathname === "/bk/absen" ||
        pathname.startsWith("/bk/santri") ||
        pathname.startsWith("/bk/tahfidz/tambah") ||
        pathname.startsWith("/bk/kesehatan/catat")
      ) {
        if (activeRole !== "SUPER_ADMIN" && activeRole !== "PENGASUHAN") {
          router.replace("/login");
        }
      } else if (activeRole === "SUPER_ADMIN") {
        if (pathname === "/bk/history") {
          router.replace("/admin/absensi");
        } else {
          router.replace("/admin/dashboard");
        }
      } else if (activeRole === "ORTU") {
        router.replace("/ortu/dashboard");
      } else if (activeRole !== "PENGASUHAN") {
        router.replace("/guru/dashboard");
      }
    } else if (pathname.startsWith("/guru")) {
      if (activeRole === "ORTU") {
        router.replace("/ortu/dashboard");
      } else if (activeRole === "SUPER_ADMIN") {
        if (
          pathname === "/guru/input-penilaian" ||
          pathname === "/guru/dashboard" ||
          pathname === "/guru/profil"
        ) {
          router.replace("/admin/dashboard");
        }
      } else if (activeRole === "PENGASUHAN") {
        if (!pathname.startsWith("/guru/santri")) {
          router.replace("/bk/dashboard");
        }
      }
    }
  }, [isAuthLoading, isAuthenticated, currentUser, activeRole, pathname, router]);

  useEffect(() => {
    if (!isAuthenticated || !activeRole) return;

    const routes: string[] = ["/sinkronisasi"];
    if (activeRole === "SUPER_ADMIN") {
      routes.push(
        "/admin/dashboard",
        "/admin/analitik",
        "/admin/santri",
        "/admin/kelas",
        "/admin/wali-kelas",
        "/admin/absensi",
        "/admin/rapor",
        "/admin/kesehatan",
        "/admin/perizinan",
        "/admin/tahfidz",
        "/bk/keaktifan",
        "/bk/nilai-materi",
        "/admin/users",
        "/admin/kategori-pelanggaran",
        "/admin/kmi-kategori",
        "/admin/kmi-kurikulum",
        "/kmi/dashboard",
        "/kmi/analitik",
        "/kmi/kurikulum",
        "/kmi/absen",
        "/kmi/izin",
        "/kmi/penilaian",
        "/kmi/santri",
        "/kmi/rekap",
        "/admin/pengaturan-nilai",
        "/admin/notifikasi",
        "/admin/feedback",
        "/admin/logs",
        "/admin/dokumentasi",
        "/admin/profil"
      );
    } else if (activeRole === "KMI") {
      routes.push(
        "/kmi/dashboard",
        "/kmi/analitik",
        "/kmi/kurikulum",
        "/kmi/absen",
        "/kmi/izin",
        "/kmi/penilaian",
        "/kmi/santri",
        "/kmi/rekap",
        "/kmi/kategori",
        "/kmi/profil"
      );
    } else if (activeRole === "PENGASUHAN") {
      routes.push(
        "/bk/dashboard",
        "/bk/analitik",
        "/bk/kesehatan",
        "/bk/perizinan",
        "/bk/tahfidz",
        "/bk/keaktifan",
        "/bk/nilai-materi",
        "/bk/penilaian",
        "/bk/santri",
        "/bk/absen",
        "/bk/history",
        "/bk/profil",
        "/kmi/dashboard",
        "/kmi/analitik",
        "/kmi/santri",
        "/kmi/rekap"
      );
    } else if (activeRole === "GURU") {
      routes.push(
        "/guru/dashboard",
        "/guru/analitik",
        "/guru/santri",
        "/guru/input-penilaian",
        "/bk/keaktifan",
        "/guru/riwayat",
        "/guru/profil",
        "/kmi/penilaian"
      );
    }

    const timer = setTimeout(() => {
      routes.forEach((r) => {
        try {
          router.prefetch(r);
        } catch {
        }
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [isAuthenticated, activeRole, router]);

  if (isAuthLoading) {
    return null;
  }

  if (!isAuthenticated || !currentUser?.id || !activeRole) {
    return null;
  }

  const isAuthorized = (() => {
    if (matchesRoute(pathname, "/sinkronisasi")) {
      return true;
    }
    if (activeRole === "SATPAM") {
      return pathname.startsWith("/satpam");
    }
    if (activeRole === "KMI") {
      return pathname.startsWith("/kmi");
    }
    if (pathname.startsWith("/kmi")) {
      if (activeRole === "SUPER_ADMIN") return true;
      if (activeRole === "GURU") return KMI_GURU_ROUTES.some((r) => matchesRoute(pathname, r));
      if (activeRole === "PENGASUHAN") return KMI_PENGASUHAN_ROUTES.some((r) => matchesRoute(pathname, r));
      return false;
    }
    if (pathname.startsWith("/satpam")) {
      return activeRole === "SUPER_ADMIN" || activeRole === "PENGASUHAN";
    }
    if (pathname.startsWith("/admin")) {
      return activeRole === "SUPER_ADMIN";
    }
    if (pathname.startsWith("/bk")) {
      if (pathname.startsWith("/bk/keaktifan") || pathname.startsWith("/bk/catatan-musyrif")) {
        return activeRole === "PENGASUHAN" || activeRole === "SUPER_ADMIN" || activeRole === "GURU";
      }
      if (
        pathname === "/bk/nilai-materi" ||
        pathname === "/bk/analitik" ||
        pathname.startsWith("/bk/tahfidz/tambah") ||
        pathname.startsWith("/bk/kesehatan/catat")
      ) {
        return activeRole === "PENGASUHAN" || activeRole === "SUPER_ADMIN";
      }
      return activeRole === "PENGASUHAN" || activeRole === "SUPER_ADMIN";
    }
    if (pathname.startsWith("/guru")) {
      if (pathname.startsWith("/guru/santri")) {
        return activeRole === "GURU" || activeRole === "SUPER_ADMIN" || activeRole === "PENGASUHAN";
      }
      return activeRole === "GURU" || activeRole === "SUPER_ADMIN";
    }
    return true;
  })();

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-transparent relative z-10 p-4 text-center">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-[#E2EBF4] dark:border-slate-800 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-[#172033] dark:text-slate-100">Akses Ditolak</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Anda tidak memiliki wewenang untuk membuka halaman ini.
          </p>
        </div>
      </div>
    );
  }

  const totalQueued = pendingSyncCount + failedSyncCount;
  const showOfflineBanner = (!isOnline || totalQueued > 0) && !matchesRoute(pathname, "/sinkronisasi");

  return (
    <div className="min-h-screen flex flex-col bg-transparent relative text-[#172033] dark:text-[#f1f5f9] transition-colors duration-200">
      <Header />
      <div className="flex-1 flex w-full">
        <Sidebar />
        <main className="relative z-10 flex-1 min-w-0 p-3 sm:p-4 md:px-7 md:py-6 lg:px-9 lg:py-7 pb-36 md:pb-12 w-full overflow-x-hidden">
          {showOfflineBanner && (
            <div
              role="status"
              className={`mb-4 px-3.5 py-2.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                !isOnline
                  ? "bg-amber-50/95 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                  : failedSyncCount > 0
                  ? "bg-rose-50/95 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                  : "bg-sky-50/95 dark:bg-sky-950/50 border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {!isOnline ? (
                  <WifiOff className="w-4 h-4 shrink-0" />
                ) : (
                  <CloudUpload className="w-4 h-4 shrink-0" />
                )}
                <p className="font-semibold leading-snug">
                  {!isOnline
                    ? `Mode Offline aktif.${totalQueued > 0 ? ` ${totalQueued} data tersimpan di antrean lokal.` : " Input absensi & penilaian tetap aman disimpan sementara di perangkat."}`
                    : failedSyncCount > 0
                    ? `${failedSyncCount} item antrean offline gagal disinkronkan${pendingSyncCount > 0 ? ` & ${pendingSyncCount} menunggu` : ""}.`
                    : `${pendingSyncCount} data antrean offline siap disinkronkan ke server.`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isOnline && pendingSyncCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void syncOfflineQueue()}
                    disabled={isSyncingQueue}
                    className="px-3 py-1 rounded-xl bg-[#1B4D3E] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#153e32] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncingQueue ? "animate-spin" : ""}`} />
                    <span>{isSyncingQueue ? "Mengirim..." : "Sinkronkan"}</span>
                  </button>
                )}
                <Link
                  href="/sinkronisasi"
                  className="px-3 py-1 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-current/20 text-[11px] font-bold hover:opacity-85 transition-opacity"
                >
                  Kelola Antrean
                </Link>
              </div>
            </div>
          )}
          <PageTransition>
            {children}
          </PageTransition>
        </main>
      </div>
      <BottomNav />
      <ToastContainer />
      <AnnouncementPopup />
    </div>
  );
}
