"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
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

const KMI_GURU_ROUTES = ["/kmi/dashboard", "/kmi/absen", "/kmi/penilaian", "/kmi/santri", "/kmi/rekap"];
const KMI_PENGASUHAN_ROUTES = ["/kmi/dashboard", "/kmi/santri", "/kmi/rekap"];

function matchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(route + "/");
}

export function RoleShell({ children }: RoleShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser, activeRole, isAuthenticated, isAuthLoading } = useMizan();

  useEffect(() => {
    if (isAuthLoading) return;

    if (!isAuthenticated || !currentUser?.id || !activeRole) {
      router.replace("/login");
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
        if (
          pathname === "/guru/input-penilaian" ||
          pathname === "/guru/dashboard" ||
          pathname === "/guru/profil"
        ) {
          router.replace("/bk/dashboard");
        }
      }
    }
  }, [isAuthLoading, isAuthenticated, currentUser, activeRole, pathname, router]);

  useEffect(() => {
    if (!isAuthenticated || !activeRole) return;

    const routes: string[] = [];
    if (activeRole === "SUPER_ADMIN") {
      routes.push(
        "/admin/dashboard",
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
        "/kmi/santri",
        "/kmi/rekap"
      );
    } else if (activeRole === "GURU") {
      routes.push(
        "/guru/dashboard",
        "/guru/santri",
        "/guru/input-penilaian",
        "/bk/keaktifan",
        "/guru/riwayat",
        "/guru/profil",
        "/kmi/dashboard",
        "/kmi/absen",
        "/kmi/penilaian",
        "/kmi/santri",
        "/kmi/rekap"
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
        pathname.startsWith("/bk/tahfidz/tambah") ||
        pathname.startsWith("/bk/kesehatan/catat")
      ) {
        return activeRole === "PENGASUHAN" || activeRole === "SUPER_ADMIN";
      }
      return activeRole === "PENGASUHAN" || activeRole === "SUPER_ADMIN";
    }
    if (pathname.startsWith("/guru")) {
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

  return (
    <div className="min-h-screen flex flex-col bg-transparent relative text-[#172033] dark:text-[#f1f5f9] transition-colors duration-200">
      <Header />
      <div className="flex-1 flex w-full">
        <Sidebar />
        <main className="relative z-10 flex-1 min-w-0 p-3 sm:p-4 md:px-7 md:py-6 lg:px-9 lg:py-7 pb-36 md:pb-12 w-full overflow-x-hidden">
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
