"use client";

import React, { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Image as ImageIcon,
  Video
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { formatScore, PenilaianRecord } from "@/lib/mock-data";
import { formatWIBDate, isVideoProof, parseWIBTimestamp } from "@/lib/date-utils";
import { OrtuShell } from "@/components/OrtuShell";
import { useOrtuSantri } from "@/lib/use-ortu-santri";

function OrtuPelanggaranContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("id") || "";

  const { settings, showToast, submitSanggahan } = useMizan();
  const {
    isClient,
    selectedSantri,
    setSelectedSantriId,
    selectSantri,
    clearSelection,
    sayyiahRecords,
    waContactUrl
  } = useOrtuSantri();

  const [sanggahanReason, setSanggahanReason] = useState("");
  const [isSubmittingSanggahan, setIsSubmittingSanggahan] = useState(false);

  const currentIndex = useMemo(() => {
    if (!sayyiahRecords.length) return -1;
    if (!requestedId) return 0;
    const found = sayyiahRecords.findIndex((r) => r.id === requestedId);
    return found >= 0 ? found : 0;
  }, [sayyiahRecords, requestedId]);

  const activeViolation: PenilaianRecord | null =
    currentIndex >= 0 ? sayyiahRecords[currentIndex] || null : null;

  const sanggahanLimitHours = settings.sanggahanTimeLimitHours || 24;
  const [nowMs] = useState(() => Date.now());

  const isWithinSanggahanWindow = (rec: PenilaianRecord | null): boolean => {
    if (!rec || rec.type !== "SAYYIAH") return false;
    if (rec.dueProcessStatus === "DIBATALKAN" || rec.dueProcessStatus === "SANGGAHAN" || rec.sanggahanDecision) {
      return false;
    }
    const createdMs = parseWIBTimestamp(rec.rawCreatedAt || rec.createdAt);
    if (isNaN(createdMs)) return true;
    return nowMs - createdMs <= sanggahanLimitHours * 3600 * 1000;
  };

  const handleAjukanSanggahan = async (penilaianId: string) => {
    const trimmed = sanggahanReason.trim();
    if (!trimmed) {
      showToast("Mohon tuliskan alasan sanggahan terlebih dahulu", "error");
      return;
    }
    setIsSubmittingSanggahan(true);
    const res = await submitSanggahan(penilaianId, trimmed);
    setIsSubmittingSanggahan(false);
    if (res.success) {
      setSanggahanReason("");
    }
  };

  const navigateIndex = (nextIdx: number) => {
    const target = sayyiahRecords[nextIdx];
    if (!target) return;
    setSanggahanReason("");
    router.replace(`/ortu/pelanggaran?id=${encodeURIComponent(target.id)}`);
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
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/ortu/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E2EBF4] text-xs font-bold text-[#172033] hover:bg-[#FAF7EE] shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </Link>
            {sayyiahRecords.length > 0 && currentIndex >= 0 && (
              <span className="text-[11px] font-bold text-[#64748B] bg-white px-3 py-1 rounded-full border border-[#E2EBF4]">
                Catatan {currentIndex + 1} dari {sayyiahRecords.length}
              </span>
            )}
          </div>

          {!activeViolation ? (
            <div className="bg-white rounded-3xl p-8 border border-[#E2EBF4] text-center space-y-2">
              <p className="text-sm font-bold text-[#172033]">Belum Ada Catatan Pelanggaran</p>
              <p className="text-xs text-[#64748B]">
                Alhamdulillah, tidak ada catatan sayyi&apos;ah aktif untuk santri ini.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-[#FECACA] overflow-hidden shadow-sm">
              <div className="px-4 py-3.5 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldAlert className="w-5 h-5 text-[#B91C1C] shrink-0" />
                  <div className="min-w-0">
                    <h1 className="text-xs sm:text-sm font-black text-[#991B1B] truncate">
                      Detail Pelanggaran Santri
                    </h1>
                    <p className="text-[10px] text-[#B91C1C] truncate">
                      {selectedSantri.name} • Kelas {selectedSantri.class}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-black bg-[#B91C1C] text-white shrink-0">
                  -{formatScore(Math.abs(activeViolation.score))}
                </span>
              </div>

              <div className="p-4 sm:p-5 space-y-4 text-xs">
                <div>
                  <p className="text-sm sm:text-base font-bold text-[#172033]">
                    {activeViolation.indicatorText || activeViolation.unsurName}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {activeViolation.category} {activeViolation.tingkat ? `• ${activeViolation.tingkat}` : ""}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[11px] bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#E2E8F0]">
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Tanggal & Jam</span>
                    <strong className="text-[#172033]">
                      {activeViolation.incidentDate
                        ? formatWIBDate(activeViolation.incidentDate, "short")
                        : activeViolation.createdAt}
                      {activeViolation.incidentTime ? ` • ${activeViolation.incidentTime}` : ""}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Guru BK / Pencatat</span>
                    <strong className="text-[#172033]">{activeViolation.guruName || "Pengasuhan"}</strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Lokasi</span>
                    <strong className="text-[#172033]">{activeViolation.location || "Lingkungan Pondok"}</strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[10px]">Saksi</span>
                    <strong className="text-[#172033]">{activeViolation.witnessName || "-"}</strong>
                  </div>
                </div>

                {activeViolation.notes && (
                  <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
                    <span className="text-[10px] font-bold text-[#64748B] block mb-0.5">Catatan Guru BK</span>
                    <p className="text-xs text-[#172033]">{activeViolation.notes}</p>
                  </div>
                )}

                {activeViolation.proofUrl ? (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-[#64748B] flex items-center gap-1">
                      {isVideoProof(activeViolation.proofUrl, activeViolation.proofFileName) ? (
                        <>
                          <Video className="w-3.5 h-3.5 text-[#1B4D3E]" /> Bukti Video dari Guru BK
                        </>
                      ) : (
                        <>
                          <ImageIcon className="w-3.5 h-3.5 text-[#1B4D3E]" /> Bukti Foto dari Guru BK
                        </>
                      )}
                    </span>
                    <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] bg-slate-50">
                      {isVideoProof(activeViolation.proofUrl, activeViolation.proofFileName) ? (
                        <video
                          src={activeViolation.proofUrl}
                          controls
                          playsInline
                          className="w-full max-h-72 bg-black"
                        />
                      ) : (
                        <img
                          src={activeViolation.proofUrl}
                          alt={activeViolation.proofFileName || "Bukti pelanggaran"}
                          className="w-full max-h-72 object-contain"
                        />
                      )}
                    </div>
                  </div>
                ) : activeViolation.proofFileName ? (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-[#E2E8F0] text-[11px] text-[#475569]">
                    Lampiran: {activeViolation.proofFileName}
                  </div>
                ) : null}

                {activeViolation.dueProcessStatus === "SANGGAHAN" ? (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                    <span className="text-[10px] font-bold text-amber-800 block">
                      Status Sanggahan: Menunggu Tinjauan Pengasuhan
                    </span>
                    {activeViolation.sanggahanReason && (
                      <p className="text-xs text-amber-900">
                        &quot;{activeViolation.sanggahanReason}&quot;
                      </p>
                    )}
                  </div>
                ) : activeViolation.sanggahanDecision === "TOLAK" ? (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-[10px] font-bold text-slate-700 block">
                      Sanggahan Ditolak Pengasuhan
                    </span>
                    {activeViolation.sanggahanNotes && (
                      <p className="text-xs text-slate-600">{activeViolation.sanggahanNotes}</p>
                    )}
                  </div>
                ) : isWithinSanggahanWindow(activeViolation) ? (
                  <div className="p-3.5 rounded-2xl bg-[#FAF7EE] border border-[#C5A059]/40 space-y-2">
                    <span className="text-[10px] font-bold text-[#854D0E] block">
                      Hak Sanggah Wali Santri (Maks. {sanggahanLimitHours} Jam)
                    </span>
                    <textarea
                      rows={3}
                      value={sanggahanReason}
                      onChange={(e) => setSanggahanReason(e.target.value)}
                      placeholder="Tuliskan alasan sanggahan atau klarifikasi..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs text-[#172033] focus:outline-none focus:border-[#1B4D3E]"
                    />
                    <button
                      type="button"
                      disabled={isSubmittingSanggahan}
                      onClick={() => handleAjukanSanggahan(activeViolation.id)}
                      className="w-full py-2 rounded-xl bg-[#A8833E] hover:bg-[#8E6D31] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isSubmittingSanggahan ? "Mengirim Sanggahan..." : "Ajukan Sanggahan"}
                    </button>
                  </div>
                ) : (
                  <p className="text-[10px] text-[#64748B]">
                    Masa sanggah ({sanggahanLimitHours} jam) untuk catatan ini telah berakhir.
                  </p>
                )}

                {sayyiahRecords.length > 1 && (
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      disabled={currentIndex <= 0}
                      onClick={() => navigateIndex(Math.max(0, currentIndex - 1))}
                      className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] text-[11px] font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={currentIndex >= sayyiahRecords.length - 1}
                      onClick={() => navigateIndex(Math.min(sayyiahRecords.length - 1, currentIndex + 1))}
                      className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] text-[11px] font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      Berikutnya <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {waContactUrl ? (
                    <a
                      href={waContactUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 rounded-xl bg-[#B91C1C] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Konfirmasi Pengasuhan (WA)</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => showToast("Nomor kontak belum diatur admin", "info")}
                      className="flex-1 py-2.5 rounded-xl bg-[#B91C1C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Konfirmasi Pengasuhan (WA)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </OrtuShell>
  );
}

export default function OrtuPelanggaranPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F2]" />}>
      <OrtuPelanggaranContent />
    </Suspense>
  );
}
