"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Bell, Save, Loader2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { NotificationType, NotificationCategory } from "@/lib/mock-data";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const CATEGORIES: NotificationCategory[] = [
  "Evaluasi Rapor",
  "Presensi Sholat",
  "Peringatan Disiplin",
  "Pengumuman Pondok"
];

function AdminNotifikasiEditContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get("id") || "";

  const { notificationList, updateNotification, showToast } = useMizan();
  const target = notificationList.find((n) => n.id === id);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<NotificationCategory>("Pengumuman Pondok");
  const [type, setType] = useState<NotificationType>("info");
  const [targetRole, setTargetRole] = useState<"ALL" | "SUPER_ADMIN" | "PENGASUHAN" | "GURU" | "ORTU">("ALL");
  const [link, setLink] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [syncedId, setSyncedId] = useState("");

  if (target && target.id !== syncedId) {
    setSyncedId(target.id);
    setTitle(target.title || "");
    setMessage(target.message || "");
    setCategory(target.category || "Pengumuman Pondok");
    setType(target.type || "info");
    setTargetRole((target.targetRole as "ALL" | "SUPER_ADMIN" | "PENGASUHAN" | "GURU" | "ORTU") || "ALL");
    setLink(target.link || "");
    setIsActive(target.isActive ?? true);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || !title.trim() || !message.trim()) {
      showToast("Judul dan pesan wajib diisi", "error");
      return;
    }
    setIsSaving(true);
    const res = await updateNotification(target.id, {
      title: title.trim(),
      message: message.trim(),
      category,
      type,
      link: link.trim(),
      isActive,
      targetRole
    });
    setIsSaving(false);
    if (res.success) {
      router.push("/admin/notifikasi");
    }
  };

  if (notificationList.length > 0 && !target) {
    return (
      <RoleShell>
        <div className="max-w-xl mx-auto py-12 text-center space-y-3">
          <p className="text-sm font-bold text-[#64748B]">Notifikasi tidak ditemukan.</p>
          <Link
            href="/admin/notifikasi"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>
      </RoleShell>
    );
  }

  return (
    <RoleShell>
      <div className="max-w-2xl mx-auto space-y-4 pb-28">
        <div>
          <Link
            href="/admin/notifikasi"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <Card className="p-5 sm:p-6 bg-white space-y-4">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7EE] text-[#A8833E] flex items-center justify-center border border-[#C5A059]/30">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-serif font-black text-[#172033]">
                Ubah Pemberitahuan
              </h1>
              <p className="text-xs text-[#64748B]">
                Perbarui isi dan target pengumuman sistem
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] block">Judul Pemberitahuan</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#D4C9B5] bg-white text-[#172033] outline-none focus:ring-1 focus:ring-[#1B4D3E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#172033] block">Pesan Lengkap</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#D4C9B5] bg-white text-[#172033] outline-none focus:ring-1 focus:ring-[#1B4D3E] resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#172033] block">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#D4C9B5] bg-white text-[#172033]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#172033] block">Tingkat Urgensi</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as NotificationType)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#D4C9B5] bg-white text-[#172033]"
                >
                  <option value="info">Informasi (Kuning)</option>
                  <option value="success">Sukses (Hijau)</option>
                  <option value="warning">Peringatan (Oranye)</option>
                  <option value="urgent">Mendesak (Merah)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#172033] block">Target Penerima</label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as "ALL" | "SUPER_ADMIN" | "PENGASUHAN" | "GURU" | "ORTU")}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#D4C9B5] bg-white text-[#172033]"
                >
                  <option value="ALL">Semua Pengguna</option>
                  <option value="SUPER_ADMIN">Super Admin Saja</option>
                  <option value="PENGASUHAN">Pengasuhan (BK)</option>
                  <option value="GURU">Pembina / Asatidzah</option>
                  <option value="ORTU">Wali Santri</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#172033] block">Tautan Halaman (Opsional)</label>
                <input
                  type="text"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="/admin/rapor"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#D4C9B5] bg-white text-[#172033]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded text-[#1B4D3E]"
              />
              <span className="text-xs font-bold text-[#172033]">Aktifkan Notifikasi</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2EBF4]">
              <Link
                href="/admin/notifikasi"
                className="px-4 py-2 rounded-xl border border-[#D4C9B5] bg-white text-[#172033] text-xs font-bold"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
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

export default function AdminNotifikasiEditPage() {
  return (
    <Suspense fallback={null}>
      <AdminNotifikasiEditContent />
    </Suspense>
  );
}
