"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  ShieldCheck,
  CalendarCheck,
  PenTool,
  LogOut,
  Lock,
  KeyRound,
  CheckCircle2,
  Camera,
  Save,
  Loader2,
  Share2,
  Smartphone,
  Apple
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card, CardSub, CardInset } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { ShareModal } from "@/components/ShareModal";

export default function GuruProfilPage() {
  const router = useRouter();
  const { currentUser, penilaianList, absensiList, logoutUser, showToast, refreshData, updateUserAvatar, getAuthHeaders } = useMizan();

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);

  const myPenilaian = penilaianList.filter(
    (p) => p.guruName === currentUser.name || p.guruId === currentUser.id
  );

  const myAbsensi = absensiList.filter(
    (a) => a.guruName === currentUser.name || a.guruId === currentUser.id
  );

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 4) {
      showToast("Kata sandi minimal 4 karakter.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Konfirmasi kata sandi tidak cocok.", "error");
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fetch("/api/auth/update-password", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({
          userId: currentUser.id,
          ...(oldPassword ? { oldPassword } : {}),
          newPassword
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast("Kata sandi berhasil diperbarui.", "success");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        showToast(data.message || "Gagal memperbarui kata sandi.", "error");
      }
    } catch {
      showToast("Kendala koneksi ke server.", "error");
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleUploadAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      showToast("Pilih file foto terlebih dahulu.", "error");
      return;
    }

    setIsSavingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("userId", currentUser.id);

      const res = await fetch("/api/upload-avatar", {
        method: "POST",
        headers: getAuthHeaders(),
        credentials: "include",
        body: formData
      });

      const data = await res.json();
      const uploadedUrl = data.data?.avatarUrl || data.avatarUrl;
      if (data.success && uploadedUrl) {
        showToast("Foto profil berhasil disimpan.", "success");
        updateUserAvatar(uploadedUrl);
        setSelectedFile(null);
        setPreviewUrl("");
        await refreshData();
      } else {
        showToast(data.message || "Gagal mengunggah foto.", "error");
      }
    } catch {
      showToast("Kendala koneksi ke server.", "error");
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleLogout = () => {
    logoutUser();
    router.push("/login");
  };

  return (
    <RoleShell>
      <div className="w-full space-y-4 overflow-x-hidden pb-36">
        <Card className="p-5 sm:p-6 text-center space-y-3 bg-white">
          <div className="mx-auto w-20 h-20 rounded-3xl mizan-card flex items-center justify-center text-2xl font-black text-[#1B4D3E] overflow-hidden">
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <Avatar initials={currentUser.avatarInitials || "MZ"} size="xl" variant="primary" />
            )}
          </div>

          <div>
            <h1 className="text-lg sm:text-2xl font-serif font-black text-[#172033]">
              {currentUser.name}
            </h1>
            <p className="text-xs font-bold text-[#A8833E] mt-0.5">
              {currentUser.roleTitle}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full mizan-pill bg-[#ECFDF5] text-[#065F46] text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Status Pembina Aktif ({currentUser.gender || "Putra"})</span>
              </div>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FAF7EE] text-[#A8833E] border border-[#C5A059]/40 hover:bg-[#F5EED9] text-xs font-bold transition-colors shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Bagikan</span>
              </button>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-2.5">
          <CardSub className="p-4 text-center">
            <span className="text-2xl sm:text-3xl font-black text-[#1B4D3E] block font-mono">
              {myPenilaian.length}
            </span>
            <span className="text-[11px] text-[#64748B] font-bold block mt-1">
              Input Sikap Dicatat
            </span>
          </CardSub>

          <CardSub className="p-4 text-center">
            <span className="text-2xl sm:text-3xl font-black text-[#059669] block font-mono">
              {myAbsensi.length}
            </span>
            <span className="text-[11px] text-[#64748B] font-bold block mt-1">
              Catatan Absensi
            </span>
          </CardSub>
        </div>

        <Card className="p-4 sm:p-5 space-y-3 bg-white">
          <span className="text-xs font-bold text-[#172033] uppercase tracking-wider block">
            Informasi Akun Pembina
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <CardInset className="p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[#94A3B8] font-bold uppercase">
                  Username
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#94A3B8]">
                  <Lock className="w-3 h-3" /> Terkunci
                </span>
              </div>
              <p className="font-bold text-[#172033] mt-0.5 font-mono">
                @{currentUser.username || "ustadz"}
              </p>
            </CardInset>

            <CardInset className="p-3">
              <span className="text-[10px] text-[#94A3B8] font-bold uppercase block">
                Kelas Binaan Utama
              </span>
              <p className="font-bold text-[#172033] mt-0.5">
                Kelas {currentUser.assignedClass || "1A"}
              </p>
            </CardInset>

            <CardInset className="p-3">
              <span className="text-[10px] text-[#94A3B8] font-bold uppercase block">
                Fokus Bimbingan
              </span>
              <p className="font-bold text-[#172033] mt-0.5">
                {currentUser.gender === "Putri" ? "Santriwati (Putri)" : "Santriwan (Putra)"}
              </p>
            </CardInset>

            <CardInset className="p-3">
              <span className="text-[10px] text-[#94A3B8] font-bold uppercase block">
                Standar Poin Absensi
              </span>
              <p className="font-bold text-[#172033] mt-0.5">
                Hadir (+0,050) • Alpa (-0,050)
              </p>
            </CardInset>
          </div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-3 bg-white">
          <div className="flex items-center justify-between pb-1 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#1B4D3E]" />
              <h2 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
                Aplikasi Mobile
              </h2>
            </div>
            <span className="text-[10px] font-bold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
              Pilihan
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl mizan-card-sub flex flex-col justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl mizan-inset flex items-center justify-center text-[#1B4D3E] shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">Android</p>
                  <p className="text-[10px] text-[#64748B] truncate">.apk (2,7 MB)</p>
                </div>
              </div>

              <a
                href="/downloads/mizan.apk"
                download="mizan.apk"
                className="w-full py-2 rounded-xl bg-[#1B4D3E] hover:bg-[#153e32] text-white text-xs font-bold text-center transition-colors block"
              >
                Unduh
              </a>
            </div>

            <div className="p-3 rounded-2xl mizan-card-sub flex flex-col justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl mizan-inset flex items-center justify-center text-[#A8833E] shrink-0">
                  <Apple className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">Apple iOS</p>
                  <p className="text-[10px] text-[#64748B] truncate">.ipa & Profil</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <a
                  href="/api/download/ios-profile"
                  className="py-1.5 px-2 rounded-xl bg-[#FAF7EE] hover:bg-[#F5EED9] text-[#A8833E] border border-[#C5A059]/40 text-xs font-bold text-center transition-colors block"
                >
                  Pasang
                </a>
                <a
                  href="/downloads/mizan.ipa"
                  download="mizan.ipa"
                  className="py-1.5 px-2 rounded-xl bg-[#172033] hover:bg-black text-white text-xs font-bold text-center transition-colors block"
                >
                  Unduh
                </a>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-3 bg-white">
          <div className="flex items-center gap-2 pb-1 border-b border-[#E2E8F0]">
            <KeyRound className="w-4 h-4 text-[#1B4D3E]" />
            <h2 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
              Ubah Kata Sandi
            </h2>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Kata Sandi Lama (Opsional)
              </label>
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Isi jika ingin verifikasi sandi saat ini"
                className="w-full px-3 py-2 text-xs bg-[#EEF2F6] border border-transparent rounded-xl focus:bg-white focus:border-[#1B4D3E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">
                  Kata Sandi Baru
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full px-3 py-2 text-xs bg-[#EEF2F6] border border-transparent rounded-xl focus:bg-white focus:border-[#1B4D3E] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">
                  Konfirmasi Kata Sandi
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full px-3 py-2 text-xs bg-[#EEF2F6] border border-transparent rounded-xl focus:bg-white focus:border-[#1B4D3E] focus:outline-none"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingPassword}
              className="py-2.5 px-5 rounded-2xl bg-[#1B4D3E] text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-[#153e32] transition-colors disabled:opacity-60"
            >
              {isSavingPassword ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </>
              )}
            </button>
          </form>
        </Card>

        <Card className="p-4 sm:p-5 space-y-3 bg-white">
          <div className="flex items-center gap-2 pb-1 border-b border-[#E2E8F0]">
            <Camera className="w-4 h-4 text-[#A8833E]" />
            <h2 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
              Foto Profil
            </h2>
          </div>

          <form onSubmit={handleUploadAvatar} className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl mizan-card border border-[#E2EBF4] overflow-hidden flex items-center justify-center shrink-0 bg-[#FAF7F2]">
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : currentUser.avatarUrl ? (
                  <img src={currentUser.avatarUrl} alt={currentUser.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-bold text-sm text-[#1B4D3E]">{currentUser.avatarInitials}</span>
                )}
              </div>

              <div className="flex-1 space-y-1">
                <label className="block text-[11px] font-bold text-[#475569]">
                  Pilih Gambar
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-[#64748B] file:mr-2.5 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-[#1B4D3E] file:text-white hover:file:bg-[#153e32] cursor-pointer"
                />
                <p className="text-[10px] text-[#94A3B8]">
                  Format JPG, PNG, atau WebP (Maksimal 5 MB).
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingAvatar || !selectedFile}
              className="py-2.5 px-5 rounded-2xl bg-[#1B4D3E] text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-[#153e32] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSavingAvatar ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </>
              )}
            </button>
          </form>
        </Card>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-3 px-4 rounded-2xl mizan-card bg-white text-xs font-bold flex items-center justify-center gap-2 text-red-600 border border-red-200 hover:bg-red-50 transition-colors shadow-xs cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>

        <ShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          initialType="USTADZ"
          targetUstadz={currentUser}
        />
      </div>
    </RoleShell>
  );
}
