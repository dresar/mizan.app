"use client";

import React, { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bug,
  Lightbulb,
  Sparkles,
  Check,
  Copy,
  Clock,
  User,
  RefreshCw,
  Trash2,
  CheckCircle2
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { FeedbackStatus, FeedbackSeverity, AIAnalysisResult } from "@/lib/mock-data";

function FeedbackDetailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const feedbackId = searchParams.get("id") || "";

  const {
    feedbackList,
    updateFeedbackStatus,
    deleteFeedback,
    refreshData,
    showToast,
    getAuthHeaders
  } = useMizan();

  const item = useMemo(
    () => feedbackList.find((f) => f.id === feedbackId) || null,
    [feedbackList, feedbackId]
  );

  const [editStatus, setEditStatus] = useState<FeedbackStatus>(() => item?.status || "Baru");
  const [editAdminNotes, setEditAdminNotes] = useState<string>(() => item?.adminNotes || "");
  const [syncedKey, setSyncedKey] = useState("");
  const curKey = item ? `${item.id}|${item.status}|${item.adminNotes || ""}` : "";
  if (curKey && curKey !== syncedKey) {
    setSyncedKey(curKey);
    if (item) {
      setEditStatus(item.status);
      setEditAdminNotes(item.adminNotes || "");
    }
  }
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [localAnalysis, setLocalAnalysis] = useState<AIAnalysisResult | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const activeAnalysis = localAnalysis || item?.aiAnalysis || null;

  const getSeverityBadge = (sev: FeedbackSeverity) => {
    switch (sev) {
      case "Kritis":
        return "bg-rose-100 text-rose-800 border-rose-300";
      case "Tinggi":
        return "bg-amber-100 text-amber-800 border-amber-300";
      case "Sedang":
        return "bg-sky-100 text-sky-800 border-sky-300";
      default:
        return "bg-slate-100 text-slate-800 border-slate-300";
    }
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setIsUpdating(true);
    try {
      await updateFeedbackStatus(item.id, editStatus, editAdminNotes);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAnalyze = async () => {
    if (!item) return;
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/feedback/analyze", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({
          title: item.title,
          description: item.description,
          category: item.category,
          pageUrl: item.pageUrl || "",
          userRole: item.userRole || "GUEST"
        })
      });
      const data = await res.json();
      if (data.success && data.data) {
        setLocalAnalysis(data.data);
        await updateFeedbackStatus(item.id, editStatus, editAdminNotes, data.data, data.data.customPrompt);
        showToast("Analisis AI selesai", "success");
      } else {
        showToast(data.message || "Gagal menganalisis", "error");
      }
    } catch {
      showToast("Koneksi gagal", "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyPrompt = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      showToast("Disalin", "info");
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      showToast("Gagal menyalin", "error");
    }
  };

  const handleDelete = async () => {
    if (!item || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await deleteFeedback(item.id);
      if (res.success) {
        router.push("/admin/feedback");
      } else {
        setConfirmDelete(false);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <RoleShell>
      <div className="space-y-4 max-w-4xl mx-auto pb-28">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/admin/feedback"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E2EBF4] text-xs font-bold text-[#172033] hover:bg-[#FAF7EE] shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
          <button
            type="button"
            onClick={() => refreshData()}
            className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan</span>
          </button>
        </div>

        {!item ? (
          <div className="p-8 rounded-3xl bg-white border border-[#E2EBF4] text-center space-y-2">
            <p className="text-sm font-bold text-[#172033]">Laporan tidak ditemukan</p>
            <p className="text-xs text-[#64748B]">ID laporan tidak valid atau sudah dihapus.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-5 rounded-3xl bg-white border border-[#E2EBF4] shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`p-2 rounded-xl border ${
                      item.type === "BUG"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-[#FAF7EE] text-[#1B4D3E] border-[#C5A059]/40"
                    }`}
                  >
                    {item.type === "BUG" ? <Bug className="w-4 h-4" /> : <Lightbulb className="w-4 h-4 text-[#C5A059]" />}
                  </span>
                  <div>
                    <h1 className="text-sm sm:text-base font-bold text-[#172033]">{item.title}</h1>
                    <p className="text-[11px] text-[#64748B]">ID: {item.id}</p>
                  </div>
                </div>
                {confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#64748B] bg-[#EEF2F6] hover:bg-[#E2E8F0] disabled:opacity-50 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={handleDelete}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isDeleting ? "Menghapus..." : "Ya, Hapus"}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#334155] whitespace-pre-wrap leading-relaxed bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2EBF4]">
                {item.description}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] pt-1">
                <div className="p-2.5 rounded-xl bg-[#FAF7EE]/60 border border-[#E9DFCE]">
                  <span className="text-[#94A3B8] block">Pengirim</span>
                  <span className="font-semibold text-[#1E293B] flex items-center gap-1 mt-0.5">
                    <User className="w-3 h-3 text-[#94A3B8]" />
                    {item.userName || "Pengguna"} ({item.userRole})
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF7EE]/60 border border-[#E9DFCE]">
                  <span className="text-[#94A3B8] block">Kategori</span>
                  <span className="font-semibold text-[#1B4D3E] mt-0.5 block">{item.category}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF7EE]/60 border border-[#E9DFCE]">
                  <span className="text-[#94A3B8] block">Halaman</span>
                  <span className="font-mono text-[#1E293B] mt-0.5 block truncate">{item.pageUrl || "-"}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF7EE]/60 border border-[#E9DFCE]">
                  <span className="text-[#94A3B8] block">Waktu</span>
                  <span className="font-semibold text-[#1E293B] flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-[#94A3B8]" />
                    {item.createdAt}
                  </span>
                </div>
              </div>
            </div>

            {item.type === "BUG" && (
              <div className="p-5 rounded-3xl bg-white border border-[#CBD5E1] shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C5A059]" />
                    <span className="text-xs sm:text-sm font-bold text-[#172033]">AI Code Inspector</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeAnalysis?.severity && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getSeverityBadge(activeAnalysis.severity)}`}>
                        {activeAnalysis.severity}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={handleAnalyze}
                      className="px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#143B30] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      {isAnalyzing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />}
                      <span>{activeAnalysis ? "Analisis Ulang" : "Analisis Bug"}</span>
                    </button>
                  </div>
                </div>

                {activeAnalysis ? (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[#475569]">Akar Masalah Arsitektur:</span>
                      <p className="text-xs text-[#334155] bg-[#F8FAFC] p-3 rounded-xl border border-[#E2E8F0] leading-relaxed">
                        {activeAnalysis.rootCause}
                      </p>
                    </div>

                    <div>
                      <span className="text-[11px] font-bold text-[#475569] block mb-1">Berkas Terkait:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {activeAnalysis.affectedFiles?.map((file, idx) => (
                          <span key={idx} className="font-mono text-[10px] bg-[#EEF2F6] text-[#1E293B] px-2 py-0.5 rounded-md border border-[#CBD5E1]">
                            {file}
                          </span>
                        ))}
                      </div>
                    </div>

                    {(item.customPrompt || activeAnalysis.recommendationPrompt) && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#475569]">
                            Prompting Teknis Perbaikan:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyPrompt(item.customPrompt || activeAnalysis.recommendationPrompt || "")
                            }
                            className="text-[10px] text-[#1B4D3E] font-bold flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            {isCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>Salin</span>
                          </button>
                        </div>
                        <pre className="w-full p-3 font-mono text-[11px] rounded-xl bg-[#0F172A] text-[#F8FAFC] whitespace-pre-wrap overflow-x-auto leading-relaxed">
                          {item.customPrompt || activeAnalysis.recommendationPrompt}
                        </pre>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Klik &quot;Analisis Bug&quot; untuk menghasilkan diagnosa arsitektur &amp; prompt perbaikan kode.
                  </p>
                )}
              </div>
            )}

            <form onSubmit={handleSaveStatus} className="p-5 rounded-3xl bg-[#FAF7EE] border border-[#E9DFCE] space-y-3">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-xs sm:text-sm font-bold text-[#172033]">Status & Penanganan Admin</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as FeedbackStatus)}
                    className="w-full h-9 px-3 text-xs rounded-xl bg-white border border-[#CBD5E1] text-[#172033] focus:outline-hidden focus:border-[#1B4D3E]"
                  >
                    <option value="Baru">Baru</option>
                    <option value="Ditinjau">Ditinjau</option>
                    <option value="Diproses">Diproses</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">Catatan Tindak Lanjut</label>
                  <input
                    type="text"
                    value={editAdminNotes}
                    onChange={(e) => setEditAdminNotes(e.target.value)}
                    placeholder="Contoh: Telah diperbaiki pada patch v1.2"
                    className="w-full h-9 px-3 text-xs rounded-xl bg-white border border-[#CBD5E1] text-[#172033] focus:outline-hidden focus:border-[#1B4D3E]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#143B30] disabled:opacity-50 transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  {isUpdating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-[#C5A059]" />}
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </RoleShell>
  );
}

export default function AdminFeedbackDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7EE]" />}>
      <FeedbackDetailContent />
    </Suspense>
  );
}
