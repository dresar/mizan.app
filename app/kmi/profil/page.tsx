"use client";

import React, { useState } from "react";
import { Lock, User } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

export default function KmiProfilPage() {
  const { currentUser, showToast } = useMizan();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim() || newPassword.length < 4) {
      showToast("Kata sandi baru minimal 4 karakter", "error");
      return;
    }
    setIsSaving(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const tok = typeof window !== "undefined" ? localStorage.getItem("mizan_token") : "";
      if (tok) headers["Authorization"] = `Bearer ${tok}`;
      const res = await fetch("/api/auth/update-password", {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        showToast(json.message || "Kata sandi berhasil diperbarui", "success");
        setOldPassword("");
        setNewPassword("");
      } else {
        showToast(json.message || "Gagal memperbarui kata sandi", "error");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RoleShell>
      <div className="max-w-2xl space-y-4">
        <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
          Profil Akun Kurikulum KMI
        </h1>

        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#1B4D3E] text-white flex items-center justify-center">
              <User className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#172033] dark:text-slate-100">{currentUser?.name}</p>
              <p className="text-xs text-[#64748B]">
                @{currentUser?.username} | {currentUser?.roleTitle || "Bagian Kurikulum KMI"}
              </p>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Unit {currentUser?.gender || "Putra"}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-100">
            <Lock className="w-4 h-4 text-[#1B4D3E]" />
            <span>Ubah Kata Sandi</span>
          </div>
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kata Sandi Lama</label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Kata Sandi Baru</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Simpan
              </button>
            </div>
          </form>
        </Card>
      </div>
    </RoleShell>
  );
}
