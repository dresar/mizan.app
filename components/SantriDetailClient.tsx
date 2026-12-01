"use client";

import React, { useState, useEffect, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useParams, usePathname } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Share2,
  Award,
  ShieldAlert,
  CalendarCheck,
  Phone,
  User,
  Scale,
  FileText,
  MessageSquare,
  Eye,
  Edit3,
  Plus,
  Trash2
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card, CardSub, CardInset } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { Pagination } from "@/components/ui/Pagination";
import { DeleteModal } from "@/components/ui/DeleteModal";
import {
  generateSantriPdf,
  generateNotaPoinPdf,
  generateSuratPeringatanPdf,
  previewSantriPdf
} from "@/lib/pdf-generator";
import { ShareModal } from "@/components/ShareModal";
import { getSantriDisciplineStatus, PenilaianRecord } from "@/lib/mock-data";

const emptySubscribe = () => () => {};

interface SantriDetailClientProps {
  mode: "bk" | "guru";
}

export function SantriDetailClient({ mode }: SantriDetailClientProps) {
  const router = useRouter();
  const params = useParams();
  const pathname = usePathname();
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const pathSeg = useMemo(() => {
    const parts = (pathname || "").split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    return last && last !== "detail" ? last : "";
  }, [pathname]);

  const rawParamId = (params?.id as string) || "";
  const santriId = pathSeg || (rawParamId !== "detail" ? rawParamId : "");

  const {
    accessibleSantriList,
    penilaianList,
    absensiList,
    keaktifanList,
    catatanMusyrifList,
    deleteCatatanMusyrif,
    showToast,
    currentUser,
    settings,
    resolveSanggahan
  } = useMizan();

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [deleteCatatanTarget, setDeleteCatatanTarget] = useState<{ id: string; label: string } | null>(null);
  const [isDeletingCatatan, setIsDeletingCatatan] = useState(false);
  const [penilaianPage, setPenilaianPage] = useState(1);
  const [absensiPage, setAbsensiPage] = useState(1);
  const PENILAIAN_PAGE_SIZE = mode === "bk" ? 6 : 8;
  const ABSENSI_PAGE_SIZE = mode === "bk" ? 10 : 12;

  const printDate = useMemo(() => {
    if (!isClient) return "";
    try {
      return new Date().toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "long",
        year: "numeric"
      });
    } catch {
      return "";
    }
  }, [isClient]);

  const santri = useMemo(() => {
    if (!santriId) return accessibleSantriList[0];
    return accessibleSantriList.find((s) => s.id === santriId || s.nis === santriId);
  }, [accessibleSantriList, santriId]);

  useEffect(() => {
    if (santri && !isSuperAdmin && currentUser?.gender && santri.gender !== currentUser.gender) {
      showToast("Akses dibatasi sesuai unit putra/putri", "error");
      router.replace(mode === "bk" ? "/bk/santri" : "/guru/santri");
    }
  }, [santri, isSuperAdmin, currentUser?.gender, router, showToast, mode]);

  const discipline = useMemo(() => {
    if (!santri) {
      return {
        status: "Aman",
        level: 0,
        label: "Aman",
        action: "",
        pic: "",
        badgeVariant: "baik" as const,
        color: "#065F46",
        bg: "bg-[#ECFDF5]"
      };
    }
    return getSantriDisciplineStatus(santri.currentScore, settings);
  }, [santri, settings]);

  const handleSendWhatsApp = () => {
    if (!santri?.waliPhone) {
      showToast("Nomor WhatsApp wali santri belum terdaftar", "error");
      return;
    }
    const cleanPhone = santri.waliPhone.replace(/[^0-9]/g, "");
    const formattedPhone = cleanPhone.startsWith("0") ? "62" + cleanPhone.substring(1) : cleanPhone;
    const msg = `Assalamu'alaikum Warahmatullahi Wabarakatuh.
Yth. Bapak/Ibu Wali dari ${santri.name} (Kelas ${santri.class}),
Pondok Pesantren Modern Raudhatussalam Mahato menginformasikan bahwa akumulasi poin adab ananda saat ini adalah ${santri.currentScore.toFixed(3)} Poin dengan status: ${discipline.label}.

Tindakan resmi pondok:
${discipline.action}

Mohon kerja sama Bapak/Ibu demi pembinaan adab dan akhlak karimah ananda. Terima kasih.
Wassalamu'alaikum Warahmatullahi Wabarakatuh.
-- Bagian Pengasuhan Santri Raudhatussalam Mahato`;

    window.open(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleCetakSP = async () => {
    if (!santri) return;
    if (
      discipline.status !== "SP 1" &&
      discipline.status !== "SP 2" &&
      discipline.status !== "SP 3" &&
      discipline.status !== "Pengembalian"
    ) {
      showToast("Status santri belum memerlukan surat peringatan", "info");
      return;
    }
    try {
      showToast(`Menyiapkan dokumen ${discipline.status}...`, "info");
      await generateSuratPeringatanPdf(santri, discipline.status, currentUser?.name);
      showToast(`Dokumen ${discipline.status} siap`, "success");
    } catch {
      showToast("Gagal mencetak surat peringatan", "error");
    }
  };

  const handleCetakNota = async (record: PenilaianRecord) => {
    if (!santri) return;
    try {
      showToast("Menyiapkan nota pengesahan poin...", "info");
      await generateNotaPoinPdf(santri, record, currentUser?.name);
      showToast("Nota poin siap dicetak", "success");
    } catch {
      showToast("Gagal mencetak nota poin", "error");
    }
  };

  const studentPenilaian = useMemo(
    () => penilaianList.filter((p) => p.santriId === santri?.id),
    [penilaianList, santri?.id]
  );
  const studentAbsensi = useMemo(
    () => absensiList.filter((a) => a.santriId === santri?.id),
    [absensiList, santri?.id]
  );
  const studentKeaktifan = useMemo(
    () => keaktifanList.filter((k) => k.santriId === santri?.id),
    [keaktifanList, santri?.id]
  );
  const studentCatatanMusyrif = useMemo(
    () => catatanMusyrifList.filter((c) => c.santriId === santri?.id),
    [catatanMusyrifList, santri?.id]
  );

  const totalPenilaianPages = Math.ceil(studentPenilaian.length / PENILAIAN_PAGE_SIZE) || 1;
  const paginatedPenilaian = useMemo(() => {
    const start = (penilaianPage - 1) * PENILAIAN_PAGE_SIZE;
    return studentPenilaian.slice(start, start + PENILAIAN_PAGE_SIZE);
  }, [studentPenilaian, penilaianPage, PENILAIAN_PAGE_SIZE]);

  const totalAbsensiPages = Math.ceil(studentAbsensi.length / ABSENSI_PAGE_SIZE) || 1;
  const paginatedAbsensi = useMemo(() => {
    const start = (absensiPage - 1) * ABSENSI_PAGE_SIZE;
    return studentAbsensi.slice(start, start + ABSENSI_PAGE_SIZE);
  }, [studentAbsensi, absensiPage, ABSENSI_PAGE_SIZE]);

  const totalHasanah = useMemo(
    () =>
      studentPenilaian
        .filter((p) => p.type === "HASANAH" && p.dueProcessStatus !== "DIBATALKAN")
        .reduce((sum, p) => sum + Math.abs(p.score), 0),
    [studentPenilaian]
  );

  const totalSayyiah = useMemo(
    () =>
      studentPenilaian
        .filter((p) => p.type === "SAYYIAH" && p.dueProcessStatus !== "DIBATALKAN")
        .reduce((sum, p) => sum + Math.abs(p.score), 0),
    [studentPenilaian]
  );

  const formatScore = (score: number) => score.toFixed(3).replace(".", ",");
  const formatScoreWithSign = (score: number) => {
    const formatted = Math.abs(score).toFixed(3).replace(".", ",");
    return score >= 0 ? `+${formatted}` : `-${formatted}`;
  };

  const getPredikat = (score: number) => {
    if (score >= 90) return { label: "MUMTAZ (ISTIMEWA)", color: "text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]" };
    if (score >= 80) return { label: "JAYYID JIDDAN (SANGAT BAIK)", color: "text-[#1B4D3E] bg-[#E8F0EC] border-[#1B4D3E]/30" };
    if (score >= 70) return { label: "JAYYID (BAIK)", color: "text-[#854D0E] bg-[#FEFCE8] border-[#FEF08A]" };
    if (score >= 60) return { label: "MAQBUL (CUKUP)", color: "text-[#C2410C] bg-[#FFF7ED] border-[#FED7AA]" };
    return { label: "RASIB / PEMBINAAN", color: "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]" };
  };

  const predikat = santri ? getPredikat(santri.currentScore) : getPredikat(70);
  const editBase = mode === "bk" ? "/bk/santri/edit" : "/guru/santri/edit";
  const currentDetailPath = mode === "bk" ? `/bk/santri/${santri?.id || ""}` : `/guru/santri/${santri?.id || ""}`;
  const signerName =
    santri?.gender === "Putri"
      ? settings.pimpinanPonpesPutri || settings.pimpinanPonpesPutra || "Pimpinan Pondok Pesantren"
      : settings.pimpinanPonpesPutra || "Pimpinan Pondok Pesantren";

  if (!santri) {
    return (
      <RoleShell>
        <div className="p-8 text-center mizan-card space-y-3">
          <p className="text-sm font-bold text-[#172033]">Data santri tidak ditemukan</p>
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 bg-[#1B4D3E] text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            Kembali
          </button>
        </div>
      </RoleShell>
    );
  }

  return (
    <RoleShell>
      <div className="w-full space-y-4 overflow-x-hidden pb-36 print:p-0 print:m-0 print:max-w-none">
        <div className="flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`${editBase}?id=${santri.id}&back=${encodeURIComponent(currentDetailPath)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF7EE] text-[#A8833E] border border-[#C5A059]/40 hover:bg-[#F5EED9] text-xs font-bold shadow-2xs transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>Ubah</span>
            </Link>

            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#1B4D3E] border border-[#A7F3D0] hover:bg-[#ECFDF5] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#C5A059]" />
              <span>Bagikan</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await previewSantriPdf(santri, studentPenilaian, studentAbsensi, printDate, studentKeaktifan);
                } catch {
                  showToast("Gagal membuka pratinjau PDF", "error");
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF7EE] text-[#1B4D3E] border border-[#C5A059]/40 hover:bg-[#F3EEDC] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#A8833E]" />
              <span>Lihat PDF</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  showToast(`Menyiapkan rapor ${santri.name}...`, "info");
                  await generateSantriPdf(santri, studentPenilaian, studentAbsensi, printDate, studentKeaktifan);
                  showToast(`Rapor ${santri.name} siap`, "success");
                } catch (err: unknown) {
                  if ((err as Error)?.name !== "AbortError") {
                    showToast("Gagal mengunduh rapor", "error");
                  }
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1B4D3E] text-white text-xs font-bold shadow-md hover:bg-[#153e32] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh</span>
            </button>
          </div>
        </div>

        <div className="hidden print:block pb-2 mb-4">
          <img src="/kop-surat.png" alt="Kop Surat Resmi" className="w-full object-contain" />
          <p className="text-[10px] text-[#64748B] text-right font-mono mt-1">
            Dokumen Dicetak Pada: {printDate}
          </p>
        </div>

        <Card className="p-4 sm:p-5 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Avatar
                initials={santri.avatar}
                src={santri.avatarUrl}
                name={santri.name}
                gender={santri.gender}
                size="2xl"
                variant={santri.gender === "Putra" ? "primary" : "gold"}
              />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-bold text-[#172033]">
                    {santri.name}
                  </h1>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${predikat.color}`}>
                    {predikat.label}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">
                  NIS: <span className="font-mono font-semibold">{santri.nis}</span> • Kelas {santri.class} ({santri.gender})
                </p>
                <p className="text-xs text-[#A8833E] mt-0.5 font-medium">
                  {santri.kamar || santri.asrama || "Asrama Pondok"}
                </p>
              </div>
            </div>

            <div className="sm:text-right w-full sm:w-auto p-3 sm:p-0 rounded-2xl bg-[#FAF7EE] sm:bg-transparent border border-[#C5A059]/20 sm:border-0 flex sm:flex-col justify-between items-center sm:items-end">
              <div>
                <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-semibold block">
                  Skor Akumulasi
                </span>
                <span className="font-mono text-xl sm:text-2xl font-black text-[#1B4D3E]">
                  {formatScore(santri.currentScore)} / {formatScore(settings.maxScore || 100)}
                </span>
              </div>
              <span className="text-[10px] text-[#64748B] mt-0.5 block">
                Skor Dasar: {formatScore(santri.baseScore || settings.defaultBaseScore || 70)}
              </span>
            </div>
          </div>
        </Card>

        {discipline.level >= 1 && (
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${discipline.bg} ${
              discipline.level >= 4 ? "border-red-300" : discipline.level >= 2 ? "border-orange-300" : "border-yellow-300"
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <ShieldAlert className="w-4 h-4 text-[#991B1B]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#172033]">
                  Status Ambang Batas: {discipline.label}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#172033] border border-[#CBD5E1]">
                  P. Jawab: {discipline.pic}
                </span>
              </div>
              <p className="text-xs text-[#475569]">
                <strong className="text-[#172033]">Tindakan:</strong> {discipline.action}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {discipline.level >= 2 && (
                <button
                  type="button"
                  onClick={handleCetakSP}
                  className="px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Surat</span>
                </button>
              )}
              {santri.waliPhone && (
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="px-3 py-1.5 rounded-xl bg-[#065F46] text-white text-xs font-bold hover:bg-[#047857] flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
          <CardSub className="p-3 sm:p-4 text-center">
            <span className="text-[10px] text-[#64748B] uppercase font-bold block mb-1">
              Skor Dasar
            </span>
            <span className="font-mono text-base sm:text-lg font-black text-[#172033]">
              {formatScore(santri.baseScore || settings.defaultBaseScore || 70)}
            </span>
            <span className="text-[9px] text-[#94A3B8] block mt-0.5">Standar Baku</span>
          </CardSub>

          <CardSub className="p-3 sm:p-4 text-center">
            <span className="text-[10px] text-[#065F46] uppercase font-bold block mb-1">
              Apresiasi Hasanah
            </span>
            <span className="font-mono text-base sm:text-lg font-black text-[#065F46]">
              +{formatScore(totalHasanah)}
            </span>
            <span className="text-[9px] text-[#065F46] block mt-0.5">
              {studentPenilaian.filter((p) => p.type === "HASANAH").length} Catatan
            </span>
          </CardSub>

          <CardSub className="p-3 sm:p-4 text-center">
            <span className="text-[10px] text-[#991B1B] uppercase font-bold block mb-1">
              Pelanggaran Sayyi&apos;ah
            </span>
            <span className="font-mono text-base sm:text-lg font-black text-[#991B1B]">
              -{formatScore(totalSayyiah)}
            </span>
            <span className="text-[9px] text-[#991B1B] block mt-0.5">
              {studentPenilaian.filter((p) => p.type === "SAYYIAH").length} Catatan
            </span>
          </CardSub>

          <CardSub className="p-3 sm:p-4 text-center">
            <span className="text-[10px] text-[#1B4D3E] uppercase font-bold block mb-1">
              Kehadiran Sholat
            </span>
            <span className="font-mono text-base sm:text-lg font-black text-[#1B4D3E]">
              {santri.totalHadir ?? 0} Kali
            </span>
            <span className="text-[9px] text-[#64748B] block mt-0.5">
              Alpa: {santri.totalAlpa || 0}
            </span>
          </CardSub>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-2.5">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-xs sm:text-sm font-bold text-[#172033]">
                  Catatan Adab & Perilaku
                </h2>
              </div>
              <span className="text-[10px] font-bold text-[#64748B]">
                {studentPenilaian.length} Riwayat
              </span>
            </div>

            <div className="space-y-2">
              {paginatedPenilaian.map((p) => {
                const isHasanah = p.type === "HASANAH";
                return (
                  <CardInset key={p.id} className="p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                              isHasanah ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                            }`}
                          >
                            {isHasanah ? "Hasanah" : "Sayyi'ah"}
                          </span>
                          <span className="text-[10px] font-bold text-[#172033]">{p.category}</span>
                          {p.dueProcessStatus === "SANGGAHAN" && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Sanggahan
                            </span>
                          )}
                          {p.dueProcessStatus === "DIBATALKAN" && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 line-through">
                              Dibatalkan
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#172033] mt-1">
                          {p.unsurName || p.indicatorText}
                        </p>
                        {p.location && (
                          <p className="text-[9px] text-[#64748B] mt-0.5">
                            Tempat: {p.location} {p.witnessName ? `• Saksi: ${p.witnessName}` : ""}
                          </p>
                        )}
                        {p.notes && (
                          <p className="text-[11px] text-[#64748B] mt-0.5 italic">
                            &quot;{p.notes}&quot;
                          </p>
                        )}
                        {mode === "bk" && p.dueProcessStatus === "SANGGAHAN" && p.sanggahanReason && (
                          <div className="mt-1.5 p-2 rounded-xl bg-amber-50 border border-amber-200 text-xs">
                            <span className="text-[10px] font-bold text-amber-900 block">
                              Alasan Sanggah Santri:
                            </span>
                            <p className="text-[11px] text-amber-800 italic mt-0.5">
                              &quot;{p.sanggahanReason}&quot;
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                type="button"
                                onClick={() => resolveSanggahan(p.id, "TERIMA", currentUser?.name)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700 cursor-pointer"
                              >
                                Terima
                              </button>
                              <button
                                type="button"
                                onClick={() => resolveSanggahan(p.id, "TOLAK", currentUser?.name)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold hover:bg-red-700 cursor-pointer"
                              >
                                Tolak
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p className="text-[9px] text-[#94A3B8]">
                            Dicatat oleh {p.guruName} • {p.createdAt}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleCetakNota(p)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-[#1B4D3E] bg-[#EEF2F6] hover:bg-[#E2EBF4] transition-colors cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Nota</span>
                          </button>
                        </div>
                      </div>

                      <span
                        className={`font-mono text-xs font-black shrink-0 ${
                          p.dueProcessStatus === "DIBATALKAN"
                            ? "text-gray-400 line-through"
                            : isHasanah
                            ? "text-emerald-700"
                            : "text-red-700"
                        }`}
                      >
                        {formatScoreWithSign(p.score)}
                      </span>
                    </div>
                  </CardInset>
                );
              })}

              {studentPenilaian.length === 0 && (
                <div className="text-center py-8 text-[#94A3B8]">
                  <Award className="w-8 h-8 mx-auto mb-1 opacity-40" />
                  <p className="text-xs font-bold">Belum ada catatan sikap</p>
                </div>
              )}
            </div>

            <Pagination
              currentPage={penilaianPage}
              totalPages={totalPenilaianPages}
              onPageChange={setPenilaianPage}
              totalItems={studentPenilaian.length}
              itemsPerPage={PENILAIAN_PAGE_SIZE}
              itemName="catatan"
            />
          </Card>

          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-2.5">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-xs sm:text-sm font-bold text-[#172033]">
                  Presensi Sholat Berjamaah
                </h2>
              </div>
              <span className="text-[10px] font-bold text-[#64748B]">
                {studentAbsensi.length} Catatan
              </span>
            </div>

            <div className="space-y-2">
              {paginatedAbsensi.map((a) => {
                const isHadir = a.status === "Hadir";
                const isAlpa = a.status === "Alpa";
                return (
                  <CardInset key={a.id} className="p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#172033]">
                            Sholat {a.waktuSholat}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                              isHadir
                                ? "bg-emerald-100 text-emerald-800"
                                : isAlpa
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {a.status}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#64748B] mt-0.5">
                          {a.date} • Dicatat: {a.guruName || "Pengasuhan"}
                        </p>
                      </div>

                      <span
                        className={`font-mono text-xs font-bold ${
                          a.scoreImpact < 0 ? "text-red-700" : "text-emerald-700"
                        }`}
                      >
                        {a.scoreImpact ? formatScoreWithSign(a.scoreImpact) : "0,000"}
                      </span>
                    </div>
                  </CardInset>
                );
              })}

              {studentAbsensi.length === 0 && (
                <div className="text-center py-8 text-[#94A3B8]">
                  <CalendarCheck className="w-8 h-8 mx-auto mb-1 opacity-40" />
                  <p className="text-xs font-bold">Belum ada log presensi sholat</p>
                </div>
              )}
            </div>

            <Pagination
              currentPage={absensiPage}
              totalPages={totalAbsensiPages}
              onPageChange={setAbsensiPage}
              totalItems={studentAbsensi.length}
              itemsPerPage={ABSENSI_PAGE_SIZE}
              itemName="presensi"
            />
          </Card>
        </div>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#A8833E]" />
              <h2 className="text-xs sm:text-sm font-bold text-[#172033]">
                Keaktifan & Partisipasi Siswa
              </h2>
            </div>
            <span className="text-[10px] font-bold text-[#1B4D3E]">
              {studentKeaktifan.length} Kegiatan
            </span>
          </div>
          {studentKeaktifan.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-3 text-center">Belum ada catatan keaktifan santri.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {studentKeaktifan.map((k) => (
                <CardInset key={k.id} className="p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#172033]">{k.namaKegiatan}</p>
                    <span className="text-[10px] font-bold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                      +{k.poinApresiasi || 0} Poin
                    </span>
                  </div>
                  <p className="text-[10px] text-[#64748B]">
                    {k.kategori} • {k.peran} ({k.tingkat}) • {k.tanggal}
                  </p>
                  {k.catatan && <p className="text-[11px] text-[#475569]">{k.catatan}</p>}
                </CardInset>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1B4D3E]" />
              <h2 className="text-xs sm:text-sm font-bold text-[#172033]">
                Catatan Pembinaan Musyrif
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-[#64748B]">
                {studentCatatanMusyrif.length} Catatan
              </span>
              <Link
                href={`/bk/catatan-musyrif/catat?santriId=${encodeURIComponent(santri.id)}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1B4D3E] text-white text-[10px] font-bold hover:bg-[#153e32] transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Catat</span>
              </Link>
            </div>
          </div>
          {studentCatatanMusyrif.length === 0 ? (
            <p className="text-xs text-[#94A3B8] py-3 text-center">
              Belum ada catatan pembinaan musyrif.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {studentCatatanMusyrif.map((c) => (
                <CardInset key={c.id} className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#172033] truncate">
                        {c.periode || "Periode Pembinaan"}
                      </p>
                      <p className="text-[10px] text-[#64748B] truncate">
                        Musyrif: {c.musyrifName} {c.createdAt ? `• ${c.createdAt}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Link
                        href={`/bk/catatan-musyrif/catat?id=${encodeURIComponent(c.id)}`}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#ECFDF5] transition-colors"
                        title="Edit catatan"
                        aria-label={`Edit catatan ${c.periode}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteCatatanTarget({ id: c.id, label: c.periode || santri.name })}
                        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus catatan"
                        aria-label={`Hapus catatan ${c.periode}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[9px] font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2EBF4] text-[#172033]">
                      Adab: {c.adabSosialSkor}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2EBF4] text-[#172033]">
                      Kemandirian: {c.kemandirianSkor}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2EBF4] text-[#172033]">
                      Kamar: {c.kebersihanKamarSkor}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#172033] leading-relaxed">
                    {c.catatanPerkembangan}
                  </p>
                  {c.rekomendasiUntukWali && (
                    <p className="text-[10px] text-[#64748B] italic">
                      Rekomendasi Wali: {c.rekomendasiUntukWali}
                    </p>
                  )}
                </CardInset>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 border-b border-[#EEF2F6] pb-2.5 mb-3">
            <User className="w-4 h-4 text-[#1B4D3E]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#172033]">
              Informasi Wali Santri
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
              <span className="text-[10px] text-[#64748B] block">Nama Wali</span>
              <p className="text-xs font-bold text-[#172033] mt-0.5">
                {santri.waliName || `Wali ${santri.name.split(" ")[0]}`}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
              <span className="text-[10px] text-[#64748B] block">Kontak Telepon / WA</span>
              <p className="text-xs font-bold text-[#172033] mt-0.5 flex items-center gap-1.5 font-mono">
                <Phone className="w-3.5 h-3.5 text-[#1B4D3E]" />
                {santri.waliPhone || "Belum terdaftar"}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
              <span className="text-[10px] text-[#64748B] block">Asrama & Kamar</span>
              <p className="text-xs font-bold text-[#172033] mt-0.5">
                {santri.kamar || "Kamar Pondok"} ({santri.asrama || "Kampus Mahato"})
              </p>
            </div>
          </div>
        </Card>

        <div className="hidden print:block pt-8 text-xs text-right space-y-12">
          <div>
            <p>Mahato, {printDate}</p>
            <p className="font-bold">Pengasuhan Pondok Pesantren</p>
          </div>
          <div className="pt-8">
            <p className="font-bold underline">( {signerName} )</p>
            <p className="text-[10px]">Pesantren Modern Raudhatussalam Mahato</p>
          </div>
        </div>

        <ShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          initialType="SANTRI"
          targetSantri={santri}
        />

        <DeleteModal
          isOpen={!!deleteCatatanTarget}
          onClose={() => !isDeletingCatatan && setDeleteCatatanTarget(null)}
          onConfirm={async () => {
            if (!deleteCatatanTarget) return;
            setIsDeletingCatatan(true);
            try {
              await deleteCatatanMusyrif(deleteCatatanTarget.id);
              setDeleteCatatanTarget(null);
            } finally {
              setIsDeletingCatatan(false);
            }
          }}
          isLoading={isDeletingCatatan}
          title="Hapus Catatan Musyrif"
          message={
            deleteCatatanTarget
              ? `Yakin ingin menghapus catatan pembinaan "${deleteCatatanTarget.label}"?`
              : undefined
          }
        />
      </div>
    </RoleShell>
  );
}
