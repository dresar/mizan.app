"use client";

import React, { useState } from "react";
import { Lightbulb, Send, MessageSquare } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { formatScore } from "@/lib/mock-data";
import { OrtuShell } from "@/components/OrtuShell";
import { useOrtuSantri } from "@/lib/use-ortu-santri";

export default function OrtuMasukanPage() {
  const { currentUser, addFeedback, showToast } = useMizan();
  const {
    isClient,
    selectedSantri,
    setSelectedSantriId,
    selectSantri,
    clearSelection,
    sayyiahRecords,
    childCatatanMusyrif,
    childFeedbacks,
    disciplineStatus
  } = useOrtuSantri();

  const [feedbackType, setFeedbackType] = useState<"SARAN" | "BUG">("SARAN");
  const [feedbackCategory, setFeedbackCategory] = useState("Perkembangan Akhlak & Adab");
  const [feedbackTitle, setFeedbackTitle] = useState("");
  const [feedbackDesc, setFeedbackDesc] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri || !feedbackTitle.trim() || !feedbackDesc.trim()) {
      showToast("Judul dan uraian wajib diisi", "error");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await addFeedback({
        type: feedbackType,
        category: feedbackCategory,
        title: `[${selectedSantri.name} - ${selectedSantri.nis}] ${feedbackTitle.trim()}`,
        description: feedbackDesc.trim(),
        pageUrl: "/ortu/masukan",
        userId: currentUser?.id || `ortu-${selectedSantri.id}`,
        userName:
          currentUser?.name && currentUser.name !== "Tamu"
            ? currentUser.name
            : selectedSantri.waliName || `Wali ${selectedSantri.name}`,
        userRole: "ORTU"
      });
      if (res.success) {
        setFeedbackTitle("");
        setFeedbackDesc("");
      }
    } finally {
      setIsSubmitting(false);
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
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/30 flex items-center justify-center text-[#A8833E]">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-[#172033]">Masukan & Rekomendasi</h1>
              <p className="text-[11px] text-[#64748B]">{selectedSantri.name} • {selectedSantri.class}</p>
            </div>
          </div>

          <div className="p-4 rounded-3xl bg-[#FAF7EE] border border-[#C5A059]/40 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[#A8833E]">
              <Lightbulb className="w-4 h-4" />
              <h2 className="text-xs font-bold uppercase">Rekomendasi Kondisi Ananda</h2>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-[#E2EBF4] space-y-1 text-xs">
              <p className="font-bold text-[#1B4D3E]">
                Skor {formatScore(selectedSantri.currentScore)} • {disciplineStatus?.label || "Aman"}
              </p>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                {sayyiahRecords.length > 0
                  ? `${sayyiahRecords.length} pelanggaran tercatat (terbaru: "${sayyiahRecords[0].indicatorText}").`
                  : "Nihil pelanggaran."}
                {(selectedSantri.totalAlpa || 0) > 0
                  ? ` Alpa sholat: ${selectedSantri.totalAlpa} kali.`
                  : " Sholat berjamaah tertib."}
              </p>
              <p className="text-[11px] font-semibold text-[#A8833E]">
                {selectedSantri.currentScore < 70 || sayyiahRecords.length > 0
                  ? "Saran: Berikan penguatan adab saat komunikasi & koordinasi dengan musyrif."
                  : "Saran: Pertahankan kedisiplinan ibadah dan hafalan ananda."}
              </p>
            </div>

            {childCatatanMusyrif.map((m) => (
              <div key={m.id} className="p-3 rounded-2xl bg-white border border-[#E2EBF4] space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#172033]">{m.musyrifName}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#ECFDF5] text-[#065F46]">
                    {m.adabSosialSkor}
                  </span>
                </div>
                <p className="text-[11px] text-[#475569]">{m.catatanPerkembangan}</p>
                {m.rekomendasiUntukWali && (
                  <p className="text-[11px] font-semibold text-[#1B4D3E]">
                    Rekomendasi: {m.rekomendasiUntukWali}
                  </p>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-3 text-xs">
            <h2 className="font-bold text-[#172033]">Kirim Masukan / Masalah</h2>

            <div className="flex items-center p-1 bg-[#F5F1E8] rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setFeedbackType("SARAN")}
                className={`flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${
                  feedbackType === "SARAN" ? "bg-white text-[#1B4D3E] shadow-xs" : "text-[#64748B]"
                }`}
              >
                Saran
              </button>
              <button
                type="button"
                onClick={() => setFeedbackType("BUG")}
                className={`flex-1 py-1.5 rounded-lg font-bold cursor-pointer ${
                  feedbackType === "BUG" ? "bg-white text-rose-700 shadow-xs" : "text-[#64748B]"
                }`}
              >
                Masalah Anak
              </button>
            </div>

            <select
              value={feedbackCategory}
              onChange={(e) => setFeedbackCategory(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] font-semibold text-[#172033]"
            >
              <option value="Perkembangan Akhlak & Adab">Perkembangan Akhlak & Adab</option>
              <option value="Masalah / Keluhan Ananda">Masalah / Keluhan Ananda</option>
              <option value="Kesehatan & Asrama">Kesehatan & Asrama</option>
              <option value="Tahfidz & Ibadah">Tahfidz & Ibadah</option>
              <option value="Saran untuk Pesantren">Saran untuk Pesantren</option>
            </select>

            <input
              type="text"
              required
              placeholder="Judul singkat..."
              value={feedbackTitle}
              onChange={(e) => setFeedbackTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
            />

            <textarea
              required
              rows={3}
              placeholder="Tulis kendala atau masukan Anda..."
              value={feedbackDesc}
              onChange={(e) => setFeedbackDesc(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033] resize-none"
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>{isSubmitting ? "Mengirim..." : "Kirim Masukan"}</span>
            </button>
          </form>

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-2.5">
            <h2 className="text-xs font-bold text-[#172033] uppercase">Riwayat ({childFeedbacks.length})</h2>
            {childFeedbacks.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A3B8]">Belum ada masukan</p>
            ) : (
              childFeedbacks.map((fb) => (
                <div key={fb.id} className="p-3 rounded-2xl border border-[#E2EBF4] space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[#172033]">{fb.title}</p>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      fb.status === "Selesai" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}>
                      {fb.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569]">{fb.description}</p>
                  {fb.adminNotes && (
                    <div className="p-2 rounded-xl bg-[#ECFDF5] text-[11px] text-[#065F46]">
                      <strong>Tanggapan:</strong> {fb.adminNotes}
                    </div>
                  )}
                  <p className="text-[10px] text-[#94A3B8]">{fb.createdAt}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </OrtuShell>
  );
}
