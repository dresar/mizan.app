"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Ticket,
  MessageSquare,
  User,
  KeyRound,
  Lock,
  Search,
  ChevronRight,
  RefreshCw,
  LogOut,
  ArrowLeft,
  ShieldCheck
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Santri } from "@/lib/mock-data";
import { Avatar } from "@/components/ui/Avatar";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";

interface OrtuShellProps {
  children: React.ReactNode;
  isClient: boolean;
  selectedSantri: Santri | null;
  onSelectSantri: (santri: Santri) => void;
  onClearSelection: () => void;
  onAfterLogin?: (santriId: string) => void;
}

const ORTU_NAV = [
  { label: "Ringkasan", href: "/ortu/dashboard", icon: LayoutDashboard },
  { label: "Tahfidz", href: "/ortu/tahfidz", icon: BookOpen },
  { label: "Izin", href: "/ortu/perizinan", icon: Ticket },
  { label: "Masukan", href: "/ortu/masukan", icon: MessageSquare },
  { label: "Akun", href: "/ortu/akun", icon: User }
];

export function OrtuShell({
  children,
  isClient,
  selectedSantri,
  onSelectSantri,
  onClearSelection,
  onAfterLogin
}: OrtuShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { santriList, settings, loginUser, logoutUser, refreshData, showToast } = useMizan();

  const [loginNis, setLoginNis] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [forgotNis, setForgotNis] = useState("");
  const [forgotVerif, setForgotVerif] = useState("");
  const [forgotNewPwd, setForgotNewPwd] = useState("");
  const [isResetting, setIsResetting] = useState(false);

  const appLogo = settings?.appLogoUrl || "/logo.png";

  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return santriList;
    return santriList.filter((s) => {
      return (
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.class.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, santriList]);

  const handleOrtuLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginNis.trim() || !loginPassword.trim()) {
      showToast("Masukkan NIS dan kata sandi", "error");
      return;
    }
    setIsLoggingIn(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: loginNis.trim(), password: loginPassword.trim() })
      });
      const data = await res.json();
      if (data.success && data.user) {
        loginUser(data.user, data.token);
        if (data.user.santriId) {
          try {
            localStorage.setItem("mizan_ortu_santri_id", data.user.santriId);
          } catch {
            void 0;
          }
          onAfterLogin?.(data.user.santriId);
        }
        showToast("Berhasil masuk", "success");
      } else {
        showToast(data.message || "Gagal masuk", "error");
      }
    } catch {
      showToast("Kendala koneksi", "error");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotNis.trim() || !forgotVerif.trim() || !forgotNewPwd.trim()) {
      showToast("Lengkapi seluruh kolom", "error");
      return;
    }
    setIsResetting(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: forgotNis.trim(),
          verification: forgotVerif.trim(),
          newPassword: forgotNewPwd.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast("Kata sandi berhasil direset", "success");
        setLoginNis(forgotNis.trim());
        setLoginPassword("");
        setForgotVerif("");
        setForgotNewPwd("");
        setShowForgotForm(false);
      } else {
        showToast(data.message || "Gagal mereset sandi", "error");
      }
    } catch {
      showToast("Kendala koneksi", "error");
    } finally {
      setIsResetting(false);
    }
  };

  const handleManualRefresh = async () => {
    try {
      setIsRefreshing(true);
      await refreshData();
      showToast("Data diperbarui", "success");
    } catch {
      showToast("Gagal memperbarui", "error");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = () => {
    logoutUser();
    onClearSelection();
    router.push("/login");
  };

  if (!isClient) {
    return (
      <div className="min-h-screen bg-transparent relative z-10 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#1B4D3E] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!selectedSantri) {
    return (
      <div className="min-h-screen bg-transparent relative z-10 flex flex-col justify-between py-6 px-3 sm:px-6">
        <div className="max-w-xl mx-auto w-full space-y-4">
          <div className="flex justify-end">
            <ThemeToggleButton showLabel />
          </div>
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#1B4D3E] p-2 shadow-md border border-[#C5A059]/40 mx-auto">
              <Image src={appLogo} alt="Mizan" width={40} height={40} className="object-contain" unoptimized />
            </div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
              MIZAN
            </h1>
          </div>

          <div className="bg-white dark:bg-[#111a2e] rounded-3xl p-4 sm:p-6 shadow-xl border border-[#E2EBF4] dark:border-slate-800 space-y-4">
            {!showForgotForm ? (
              <form onSubmit={handleOrtuLogin} className="space-y-3 pb-4 border-b border-[#E2EBF4]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#1B4D3E]" />
                    <h3 className="text-xs font-bold text-[#172033]">Masuk Akun</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowForgotForm(true)}
                    className="text-[11px] font-bold text-[#A8833E] hover:underline cursor-pointer"
                  >
                    Lupa Sandi?
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="relative">
                    <User className="w-3.5 h-3.5 absolute left-3 top-3 text-[#94A3B8]" />
                    <input
                      type="text"
                      placeholder="No. Stambuk / NIS"
                      value={loginNis}
                      onChange={(e) => setLoginNis(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-xs font-semibold focus:outline-none focus:border-[#1B4D3E] text-[#172033]"
                    />
                  </div>

                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-[#94A3B8]" />
                    <input
                      type="password"
                      placeholder="Kata Sandi (RDS1234)"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-xs font-semibold focus:outline-none focus:border-[#1B4D3E] text-[#172033]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isLoggingIn ? "Memeriksa" : "Masuk"}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-3 pb-4 border-b border-[#E2EBF4]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#A8833E]" />
                    <h3 className="text-xs font-bold text-[#172033]">Reset Kata Sandi</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowForgotForm(false)}
                    className="text-[11px] font-bold text-[#64748B] hover:underline cursor-pointer"
                  >
                    Kembali
                  </button>
                </div>

                <input
                  type="text"
                  required
                  placeholder="No. Stambuk / NIS Santri"
                  value={forgotNis}
                  onChange={(e) => setForgotNis(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-xs font-semibold focus:outline-none focus:border-[#1B4D3E] text-[#172033]"
                />
                <input
                  type="text"
                  required
                  placeholder="Verifikasi: 4 digit akhir No. HP Wali (atau Kelas)"
                  value={forgotVerif}
                  onChange={(e) => setForgotVerif(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-xs font-semibold focus:outline-none focus:border-[#1B4D3E] text-[#172033]"
                />
                <input
                  type="password"
                  required
                  placeholder="Kata Sandi Baru (min. 4 karakter)"
                  value={forgotNewPwd}
                  onChange={(e) => setForgotNewPwd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-xs font-semibold focus:outline-none focus:border-[#1B4D3E] text-[#172033]"
                />

                <button
                  type="submit"
                  disabled={isResetting}
                  className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isResetting ? "Menyimpan..." : "Simpan Sandi Baru"}
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#172033]">Pilih Santri</span>
                <span className="text-[10px] font-bold text-[#A8833E]">{santriList.length}</span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
                <input
                  type="text"
                  placeholder="Cari nama, NIS, atau kelas..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-xs font-semibold focus:outline-none focus:border-[#1B4D3E] text-[#172033]"
                />
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-[#F1F5F9] border border-[#E2EBF4] rounded-2xl">
                {filteredSearchResults.map((santri) => (
                  <button
                    key={santri.id}
                    type="button"
                    onClick={() => onSelectSantri(santri)}
                    className="w-full p-2.5 flex items-center justify-between text-left hover:bg-[#FAF7EE] transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        initials={santri.avatar}
                        size="sm"
                        variant={santri.gender === "Putri" ? "gold" : "primary"}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#172033] group-hover:text-[#1B4D3E] truncate">
                          {santri.name}
                        </p>
                        <p className="text-[10px] text-[#94A3B8] font-mono">
                          {santri.nis} • {santri.class}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#C5A059] shrink-0" />
                  </button>
                ))}
                {filteredSearchResults.length === 0 && (
                  <div className="p-5 text-center text-xs text-[#94A3B8]">
                    Santri tidak ditemukan
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between">
              <Link
                href="/login"
                className="text-xs font-bold text-[#64748B] hover:text-[#172033] flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Login Pembina</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent relative z-10 flex flex-col text-[#172033] dark:text-slate-100 transition-colors duration-200">
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-md border-b border-[#E2EBF4] dark:border-slate-800 px-3 sm:px-6 h-14 flex items-center justify-between gap-2 shadow-2xs transition-colors duration-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/ortu/dashboard" className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[#1B4D3E] p-1 flex items-center justify-center shadow-xs">
              <Image src={appLogo} alt="Mizan" width={24} height={24} className="object-contain" unoptimized />
            </div>
            <span className="font-serif font-black text-sm text-[#172033] dark:text-slate-100 tracking-tight">
              MIZAN
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 ml-4" aria-label="Menu Orang Tua">
            {ORTU_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                    isActive
                      ? "bg-[#1B4D3E] text-white shadow-2xs"
                      : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100 hover:bg-[#FAF7EE] dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggleButton />
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl border border-[#E2EBF4] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#172033] dark:text-slate-100 text-xs font-bold hover:bg-[#FAF7EE] dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
            aria-label="Segarkan"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#A8833E] ${isRefreshing ? "animate-spin" : ""}`} />
          </button>
          {santriList.length > 1 && (
            <button
              type="button"
              onClick={onClearSelection}
              className="px-2.5 py-1.5 rounded-xl border border-[#E2EBF4] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#172033] dark:text-slate-100 text-xs font-bold hover:bg-[#FAF7EE] dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-emerald-400" />
              <span className="hidden sm:inline">Ganti</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] transition-colors flex items-center gap-1 cursor-pointer"
            aria-label="Keluar"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full px-3 sm:px-6 py-4 md:py-6 pb-24 md:pb-10 space-y-3.5 flex-1">
        {children}
      </main>

      <nav
        className="md:hidden fixed bottom-2 inset-x-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-full z-40 shadow-xl px-1.5 py-1.5 border border-[#E2EBF4] dark:border-slate-800 transition-colors duration-200"
        aria-label="Menu Bawah Orang Tua"
      >
        <div className="flex items-center justify-around gap-0.5">
          {ORTU_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex-1 flex flex-col items-center justify-center min-h-[42px] py-1 px-0.5 rounded-full transition-all text-center ${
                  isActive
                    ? "text-[#1B4D3E] dark:text-emerald-400 font-black bg-[#ECFDF5] dark:bg-emerald-950/60"
                    : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100 font-medium"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] mt-0.5 leading-none truncate max-w-[58px]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
