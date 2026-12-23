"use client";

import React, { useState } from "react";
import { X, Bug, Lightbulb, RefreshCw, Send } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { FeedbackType } from "@/lib/mock-data";
import { Portal } from "@/components/ui/Portal";

const CATEGORY_OPTIONS = [
  "Absensi Sholat",
  "Input Penilaian & Sikap",
  "Rapor Santri & PDF",
  "Data Santri",
  "Data Kelas & Wali",
  "Portal Wali Santri",
  "Dashboard Pondok",
  "Login & Autentikasi",
  "Pengaturan & Master",
  "Lainnya"
];

function inferCategory(path: string): string {
  if (path.includes("absen")) return "Absensi Sholat";
  if (path.includes("rapor")) return "Rapor Santri & PDF";
  if (path.includes("penilaian")) return "Input Penilaian & Sikap";
  if (path.includes("santri")) return "Data Santri";
  if (path.includes("kelas")) return "Data Kelas & Wali";
  if (path.includes("ortu")) return "Portal Wali Santri";
  if (path.includes("login")) return "Login & Autentikasi";
  return "Dashboard Pondok";
}

function FeedbackModalContent({ initialType }: { initialType: FeedbackType }) {
  const { setIsFeedbackModalOpen, currentUser, activeRole, addFeedback, showToast } = useMizan();
  const initialPath = typeof window !== "undefined" ? window.location.pathname : "";

  const [type, setType] = useState<FeedbackType>(initialType);
  const [category, setCategory] = useState<string>(() => inferCategory(initialPath));
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleClose = () => {
    setIsFeedbackModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast("Judul wajib diisi", "error");
      return;
    }
    if (!description.trim()) {
      showToast("Deskripsi wajib diisi", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await addFeedback({
        type,
        category,
        title: title.trim(),
        description: description.trim(),
        pageUrl: initialPath,
        userId: currentUser?.id || "",
        userName: currentUser?.name || "Pengguna",
        userRole: activeRole || "GUEST"
      });
      if (res.success) {
        setTitle("");
        setDescription("");
        setIsFeedbackModalOpen(false);
      }
    } catch {
      showToast("Gagal mengirim", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs select-none"
        onClick={handleClose}
      >
        <div
          className="w-full max-w-lg max-h-[90vh] bg-white dark:bg-slate-900 rounded-3xl border border-[#E2EBF4] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden text-[#172033] dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2EBF4] dark:border-slate-800 bg-[#FAF7EE]/60 dark:bg-slate-800/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#1B4D3E]/10 dark:bg-emerald-950/60 text-[#1B4D3E] dark:text-emerald-400 flex items-center justify-center font-bold">
                {type === "BUG" ? <Bug className="w-4 h-4" /> : <Lightbulb className="w-4 h-4 text-[#C5A059]" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#172033] dark:text-slate-100">
                  {type === "BUG" ? "Lapor Kendala Sistem" : "Saran Pengembangan Sistem"}
                </h3>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {currentUser?.name ? `${currentUser.name} (${activeRole || "Pengguna"})` : "Pengguna Mizan"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-7 h-7 rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex items-center p-1 bg-[#F5F1E8] dark:bg-slate-800 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setType("SARAN")}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === "SARAN"
                    ? "bg-white dark:bg-slate-700 text-[#1B4D3E] dark:text-emerald-400 shadow-xs"
                    : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100"
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Saran</span>
              </button>
              <button
                type="button"
                onClick={() => setType("BUG")}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  type === "BUG"
                    ? "bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-400 shadow-xs"
                    : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100"
                }`}
              >
                <Bug className="w-3.5 h-3.5" />
                <span>Bug</span>
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-xl bg-white border border-[#CBD5E1] text-[#172033] focus:outline-hidden focus:border-[#1B4D3E]"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                {type === "BUG" ? "Gejala Masalah" : "Judul Saran"}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === "BUG" ? "Contoh: Presensi Subuh gagal tersimpan" : "Contoh: Tambahkan tombol unduh per asrama"}
                className="w-full h-9 px-3 text-xs rounded-xl bg-white border border-[#CBD5E1] text-[#172033] placeholder:text-[#94A3B8] focus:outline-hidden focus:border-[#1B4D3E]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                {type === "BUG" ? "Uraian & Kronologi Bug" : "Deskripsi Usulan"}
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  type === "BUG"
                    ? "Jelaskan langkah yang memicu kendala atau pesan galat..."
                    : "Uraikan manfaat dan alur fitur yang diharapkan..."
                }
                className="w-full p-3 text-xs rounded-xl bg-white border border-[#CBD5E1] text-[#172033] placeholder:text-[#94A3B8] focus:outline-hidden focus:border-[#1B4D3E] resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2EBF4]">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#64748B] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#143B30] disabled:opacity-50 transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-[#C5A059]" />}
                <span>Kirim</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Portal>
  );
}

export function FeedbackModal() {
  const { isFeedbackModalOpen, feedbackInitialType } = useMizan();
  if (!isFeedbackModalOpen) return null;
  return <FeedbackModalContent key={feedbackInitialType || "SARAN"} initialType={feedbackInitialType || "SARAN"} />;
}
