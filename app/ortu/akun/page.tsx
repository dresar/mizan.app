"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Lock, KeyRound, ShieldCheck, Phone, LogOut, RefreshCw } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { OrtuShell } from "@/components/OrtuShell";
import { useOrtuSantri } from "@/lib/use-ortu-santri";

export default function OrtuAkunPage() {
  const router = useRouter();
  const { currentUser, isAuthenticated, refreshData, logoutUser, showToast, getAuthHeaders } = useMizan();
  const {
    isClient,
    selectedSantri,
    setSelectedSantriId,
    selectSantri,
    clearSelection
  } = useOrtuSantri();

  const [waliName, setWaliName] = useState("");
  const [waliPhone, setWaliPhone] = useState("");
  const [profileVerification, setProfileVerification] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verification, setVerification] = useState("");
  const [isSavingPwd, setIsSavingPwd] = useState(false);
  const [syncedSantriId, setSyncedSantriId] = useState("");

  if (selectedSantri && selectedSantri.id !== syncedSantriId) {
    setSyncedSantriId(selectedSantri.id);
    setWaliName(selectedSantri.waliName || "");
    setWaliPhone(selectedSantri.waliPhone || "");
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri) return;
    setIsSavingProfile(true);
    try {
      const res = await fetch("/api/ortu/profile", {
        method: "PATCH",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({
          santriId: selectedSantri.id,
          waliName: waliName.trim(),
          waliPhone: waliPhone.trim(),
          verification: profileVerification.trim() || (!selectedSantri.waliPhone ? selectedSantri.class : "")
        })
      });
      const data = await res.json();
      if (data.success) {
        setProfileVerification("");
        await refreshData();
        showToast("Profil wali disimpan", "success");
      } else {
        showToast(data.message || "Gagal menyimpan", "error");
      }
    } catch {
      showToast("Kendala jaringan", "error");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangeOrResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri) return;
    if (newPassword.length < 4) {
      showToast("Kata sandi minimal 4 karakter", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Konfirmasi sandi tidak cocok", "error");
      return;
    }

    setIsSavingPwd(true);
    try {
      let res: Response;
      if (isAuthenticated && currentUser?.id) {
        res = await fetch("/api/auth/update-password", {
          method: "POST",
          headers: getAuthHeaders(true),
          credentials: "include",
          body: JSON.stringify({
            userId: currentUser.id,
            newPassword
          })
        });
      } else {
        res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: selectedSantri.nis,
            verification: verification.trim() || selectedSantri.class,
            newPassword
          })
        });
      }
      const data = await res.json();
      if (data.success) {
        setNewPassword("");
        setConfirmPassword("");
        setVerification("");
        showToast("Kata sandi berhasil diperbarui", "success");
      } else {
        showToast(data.message || "Gagal memperbarui sandi", "error");
      }
    } catch {
      showToast("Kendala jaringan", "error");
    } finally {
      setIsSavingPwd(false);
    }
  };

  return (
    <OrtuShell
      isClient={isClient}
      selectedSantri={selectedSantri}
      onSelectSantri={selectSantri}
      onClearSelection={clearSelection}
      onAfterLogin={(id) => setSelectedSantriId(id)}
    >
      {selectedSantri && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/30 flex items-center justify-center text-[#1B4D3E]">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-[#172033]">Akun Wali Santri</h1>
                <p className="text-[11px] text-[#64748B]">NIS: {selectedSantri.nis} • {selectedSantri.class}</p>
              </div>
            </div>
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
              isAuthenticated ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}>
              {isAuthenticated ? "Terautentikasi" : "Akses Cepat"}
            </span>
          </div>

          <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#1B4D3E]" />
              <h2 className="font-bold text-[#172033]">Data Wali Santri</h2>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Nama Wali</label>
              <input
                type="text"
                value={waliName}
                onChange={(e) => setWaliName(e.target.value)}
                placeholder="Nama orang tua / wali"
                className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">No. WhatsApp Wali</label>
              <input
                type="text"
                value={waliPhone}
                onChange={(e) => setWaliPhone(e.target.value)}
                placeholder="08xxxxxxxxxx (digunakan juga untuk verifikasi lupa sandi)"
                className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
              />
            </div>

            {!isAuthenticated && (
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">
                  Verifikasi (Kode Kelas / 4 digit terakhir WA terdaftar)
                </label>
                <div className="relative">
                  <ShieldCheck className="w-3.5 h-3.5 absolute left-3 top-3 text-[#94A3B8]" />
                  <input
                    type="text"
                    required={!!selectedSantri.waliPhone}
                    value={profileVerification}
                    onChange={(e) => setProfileVerification(e.target.value)}
                    placeholder="Kode Kelas / 4 digit terakhir WA terdaftar"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSavingProfile}
              className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white font-bold disabled:opacity-50 cursor-pointer"
            >
              {isSavingProfile ? "Menyimpan..." : "Simpan Data Wali"}
            </button>
          </form>

          <form onSubmit={handleChangeOrResetPassword} className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#A8833E]" />
              <h2 className="font-bold text-[#172033]">
                {isAuthenticated ? "Ganti Kata Sandi" : "Atur / Lupa Kata Sandi"}
              </h2>
            </div>

            {!isAuthenticated && (
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">
                  Verifikasi ({selectedSantri.waliPhone ? "4 digit akhir No. HP Wali" : "Nama Kelas Santri"})
                </label>
                <div className="relative">
                  <ShieldCheck className="w-3.5 h-3.5 absolute left-3 top-3 text-[#94A3B8]" />
                  <input
                    type="text"
                    required
                    value={verification}
                    onChange={(e) => setVerification(e.target.value)}
                    placeholder={selectedSantri.waliPhone ? "4 digit terakhir No. HP" : `Contoh: ${selectedSantri.class}`}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Kata Sandi Baru</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-[#94A3B8]" />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Ulangi Kata Sandi Baru</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-3 text-[#94A3B8]" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingPwd}
              className="w-full py-2.5 rounded-xl bg-[#A8833E] text-white font-bold disabled:opacity-50 cursor-pointer"
            >
              {isSavingPwd ? "Menyimpan..." : "Simpan Kata Sandi"}
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                clearSelection();
                router.push("/ortu/dashboard");
              }}
              className="py-2.5 rounded-2xl bg-white border border-[#E2EBF4] text-[#172033] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#1B4D3E]" />
              <span>Ganti Santri</span>
            </button>
            <button
              type="button"
              onClick={() => {
                logoutUser();
                clearSelection();
                router.push("/login");
              }}
              className="py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}
    </OrtuShell>
  );
}
