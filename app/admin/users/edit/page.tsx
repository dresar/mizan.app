"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Upload, UserCog, Loader2, Save } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Role } from "@/lib/mock-data";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

function AdminUserEditContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const userId = searchParams.get("id") || "";
  const backHref = searchParams.get("back") || "/admin/users";

  const { userList, santriList, kelasList, updateUser, refreshData, showToast } = useMizan();
  const targetUser = userList.find((u) => u.id === userId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("GURU");
  const [roleTitle, setRoleTitle] = useState("");
  const [gender, setGender] = useState<"Putra" | "Putri">("Putra");
  const [assignedClass, setAssignedClass] = useState("");
  const [santriId, setSantriId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [newPassword, setNewPassword] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [syncedUserId, setSyncedUserId] = useState("");

  if (targetUser && targetUser.id !== syncedUserId) {
    setSyncedUserId(targetUser.id);
    setName(targetUser.name || "");
    setRole(targetUser.role || "GURU");
    setRoleTitle(targetUser.roleTitle || "");
    setGender(targetUser.gender === "Putri" ? "Putri" : "Putra");
    setAssignedClass(targetUser.assignedClass || "");
    setSantriId(targetUser.santriId || "");
    setIsActive(targetUser.isActive ?? true);
    setAvatarUrl(targetUser.avatarUrl || "");
  }

  const linkedByOther = new Set(
    userList
      .filter((u) => u.role === "ORTU" && u.id !== targetUser?.id && u.santriId)
      .map((u) => u.santriId as string)
  );

  const selectedSantri = santriList.find((s) => s.id === santriId) || null;

  const handleRoleChange = (nextRole: Role) => {
    setRole(nextRole);
    if (nextRole === "ORTU") {
      const s = santriList.find((item) => item.id === santriId);
      if (s) {
        setGender(s.gender === "Putri" ? "Putri" : "Putra");
        setAssignedClass(s.class);
        if (!roleTitle.trim() || roleTitle.startsWith("Wali Santri")) {
          setRoleTitle(`Wali Santri (${s.name})`);
        }
      }
    } else {
      setSantriId("");
    }
  };

  const handleSantriPick = (nextSantriId: string) => {
    setSantriId(nextSantriId);
    const s = santriList.find((item) => item.id === nextSantriId);
    if (!s) return;
    const waliName = s.waliName && s.waliName.trim() ? s.waliName.trim() : `Wali ${s.name}`;
    setName(waliName);
    setGender(s.gender === "Putri" ? "Putri" : "Putra");
    setAssignedClass(s.class);
    setRoleTitle(`Wali Santri (${s.name})`);
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Pilih berkas gambar (JPG/PNG/WebP)", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran foto maksimal 5 MB", "error");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUser || !name.trim()) return;
    if (role === "ORTU" && !santriId) {
      showToast("Pilih santri untuk akun wali santri", "error");
      return;
    }
    setIsSaving(true);
    try {
      let finalAvatar = avatarUrl;
      if (selectedFile) {
        const fd = new FormData();
        fd.append("file", selectedFile);
        fd.append("userId", targetUser.id);
        const token = typeof window !== "undefined" ? localStorage.getItem("mizan_token") : null;
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const upRes = await fetch("/api/upload-avatar", {
          method: "POST",
          headers,
          credentials: "include",
          body: fd
        });
        const upJson = await upRes.json();
        if (!upRes.ok || !upJson.success) {
          throw new Error(upJson.message || "Gagal mengunggah foto pengguna");
        }
        finalAvatar = upJson.data?.avatarUrl || upJson.avatarUrl || finalAvatar;
      }

      const resolvedRoleTitle =
        role === "ORTU"
          ? `Wali Santri (${selectedSantri?.name || name.trim()})`
          : roleTitle.trim();

      const payload: {
        name: string;
        role: Role;
        roleTitle: string;
        gender: "Putra" | "Putri";
        assignedClass: string;
        santriId?: string;
        isActive: boolean;
        avatarUrl: string;
        password?: string;
      } = {
        name: name.trim(),
        role,
        roleTitle: resolvedRoleTitle,
        gender,
        assignedClass: role === "ORTU" ? selectedSantri?.class || assignedClass : assignedClass,
        santriId: role === "ORTU" ? santriId : "",
        isActive,
        avatarUrl: finalAvatar
      };
      if (newPassword.trim()) {
        if (newPassword.trim().length < 4) {
          showToast("Kata sandi minimal 4 karakter", "error");
          setIsSaving(false);
          return;
        }
        payload.password = newPassword.trim();
      }

      const res = await updateUser(targetUser.id, payload);
      if (res.success) {
        await refreshData();
        router.push(backHref);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal memperbarui data pengguna", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (userList.length > 0 && !targetUser) {
    return (
      <RoleShell>
        <div className="max-w-xl mx-auto py-12 text-center space-y-3">
          <p className="text-sm font-bold text-[#64748B]">Pengguna tidak ditemukan.</p>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>
      </RoleShell>
    );
  }

  const defaultAvatar =
    gender === "Putri" ? "/default-avatar-ustadzah.jpg" : "/default-avatar-ustadz.jpg";
  const displayedPhoto = previewUrl || avatarUrl || defaultAvatar;

  return (
    <RoleShell>
      <div className="max-w-2xl mx-auto space-y-4 pb-28">
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <Card className="p-5 sm:p-6 bg-white space-y-5">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7EE] text-[#A8833E] flex items-center justify-center border border-[#C5A059]/30">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-serif font-black text-[#172033]">
                Ubah Akun Pengguna Semua Peran
              </h1>
              <p className="text-xs text-[#64748B]">
                @{targetUser?.username || "pengguna"} • Perbarui biodata, peran, tautan santri, atau foto profil
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-[#FAF7EE] border border-[#E2E8F0]">
              <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#C5A059]/40 bg-white shrink-0">
                <img
                  src={displayedPhoto}
                  alt={name || "Foto Profil"}
                  onError={(e) => {
                    e.currentTarget.src = defaultAvatar;
                  }}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="flex-1 text-center sm:text-left space-y-2">
                <p className="text-xs font-bold text-[#172033]">Foto Profil Pengguna</p>
                <p className="text-[11px] text-[#64748B]">
                  Format JPG/PNG/WebP maksimal 5 MB.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer hover:bg-[#153e32]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{selectedFile ? "Ganti" : "Unggah"}</span>
                </button>
                {selectedFile && (
                  <p className="text-[10px] font-bold text-[#065F46]">
                    Berkas dipilih: {selectedFile.name}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                  Jabatan / Gelar Tugas
                </label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Wali Kelas / Musyrif / Wali Santri"
                  className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                  Peran Sistem
                </label>
                <select
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as Role)}
                  className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                >
                  <option value="GURU">Asatidzah / Guru</option>
                  <option value="KMI">Kurikulum KMI</option>
                  <option value="PENGASUHAN">Pengasuhan / BK</option>
                  <option value="SATPAM">Satpam Gerbang</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                  <option value="ORTU">Wali Santri / Orang Tua</option>
                </select>
              </div>

              {role === "ORTU" && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Santri Terkait *
                  </label>
                  <select
                    required
                    value={santriId}
                    onChange={(e) => handleSantriPick(e.target.value)}
                    className="w-full p-2.5 text-xs bg-[#FDF2F8] border border-[#FBCFE8] rounded-xl text-[#172033] focus:bg-white focus:border-[#BE185D] outline-none"
                  >
                    <option value="">-- Pilih Santri --</option>
                    {[...santriList]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((s) => {
                        const linked = linkedByOther.has(s.id);
                        return (
                          <option key={s.id} value={s.id} disabled={linked}>
                            {s.name} • NIS {s.nis} • {s.class} • {s.gender}{linked ? " (sudah ada akun wali)" : ""}
                          </option>
                        );
                      })}
                  </select>
                  <p className="text-[10px] text-[#64748B] mt-1">
                    {selectedSantri
                      ? `Wali ${selectedSantri.name} • NIS ${selectedSantri.nis} • Kelas ${selectedSantri.class}`
                      : "Akun wali santri wajib terhubung ke satu santri."}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                  Unit Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "Putra" | "Putri")}
                  className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                >
                  <option value="Putra">Putra</option>
                  <option value="Putri">Putri</option>
                </select>
              </div>

              {role !== "ORTU" && (
              <div>
                <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                  Kelas Binaan
                </label>
                <select
                  value={assignedClass}
                  onChange={(e) => setAssignedClass(e.target.value)}
                  className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                >
                  <option value="">Tidak Ditugaskan</option>
                  {kelasList.map((cls) => (
                    <option key={cls} value={cls}>{cls}</option>
                  ))}
                </select>
              </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                  Kata Sandi Baru (Opsional)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak diubah"
                  className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded text-[#1B4D3E] accent-[#1B4D3E]"
              />
              <span className="text-xs font-bold text-[#172033]">Akun Aktif</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
              <Link
                href={backHref}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-[#64748B] bg-[#EEF2F6] hover:bg-[#E2E8F0]"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1B4D3E] hover:bg-[#153e32] disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Simpan</span>
              </button>
            </div>
          </form>
        </Card>
      </div>
    </RoleShell>
  );
}

export default function AdminUsersEditPage() {
  return (
    <Suspense fallback={null}>
      <AdminUserEditContent />
    </Suspense>
  );
}
