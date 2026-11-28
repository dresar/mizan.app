"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Sparkles,
  Award,
  ShieldAlert,
  Clock,
  Calendar,
  Download,
  MessageSquare,
  Sun,
  Moon,
  FileText,
  CheckCheck,
  MapPin,
  UserCheck,
  Bell,
  PhoneCall,
  BookOpen,
  Ticket,
  User,
  ChevronRight,
  ChevronLeft,
  X,
  Image as ImageIcon,
  Video,
  Eye
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { formatScore, PenilaianRecord } from "@/lib/mock-data";
import { Avatar } from "@/components/ui/Avatar";
import { generateSantriPdf, previewSantriPdf } from "@/lib/pdf-generator";
import { formatWIBDate, getWIBDate } from "@/lib/date-utils";
import { OrtuShell } from "@/components/OrtuShell";
import { useOrtuSantri } from "@/lib/use-ortu-santri";

function isVideoProof(url?: string, name?: string): boolean {
  const target = (url || name || "").toLowerCase();
  return /\.(mp4|webm|mov|m4v|avi|3gp)(\?|$)/.test(target);
}

function parseWIBTimestamp(raw?: string): number {
  if (!raw) return NaN;
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  if (trimmed.includes("T") || trimmed.endsWith("Z")) {
    return Date.parse(trimmed);
  }
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const withSec = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
    return Date.parse(`${withSec.replace(" ", "T")}+07:00`);
  }
  return Date.parse(trimmed);
}

const SEEN_VIOLATIONS_LIMIT = 50;

function getSeenViolationIds(santriId: string): string[] {
  try {
    const raw = localStorage.getItem(`mizan_seen_violations_${santriId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === "string");
      }
    }
    const legacy = localStorage.getItem(`mizan_seen_violation_${santriId}`);
    if (legacy) return [legacy];
  } catch {
    void 0;
  }
  return [];
}

function markViolationIdsSeen(santriId: string, ids: string[]): void {
  if (!ids.length) return;
  try {
    const merged = Array.from(new Set([...ids, ...getSeenViolationIds(santriId)])).slice(0, SEEN_VIOLATIONS_LIMIT);
    localStorage.setItem(`mizan_seen_violations_${santriId}`, JSON.stringify(merged));
  } catch {
    void 0;
  }
}

export default function OrtuDashboardPage() {
  const { settings, showToast, submitSanggahan } = useMizan();
  const {
    isClient,
    selectedSantri,
    setSelectedSantriId,
    selectSantri,
    clearSelection,
    studentPenilaian,
    hasanahRecords,
    sayyiahRecords,
    latestSayyiah,
    studentAbsensi,
    childTahfidz,
    childPerizinan,
    childKeaktifan,
    childNilaiMateri,
    childFeedbacks,
    disciplineStatus,
    waContactUrl
  } = useOrtuSantri();

  const [activeTab, setActiveTab] = useState<
    "RINGKASAN" | "KEBAIKAN" | "PELANGGARAN" | "PRESENSI" | "KEAKTIFAN" | "NILAI" | "RAPOR"
  >("RINGKASAN");
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [absensiFilter, setAbsensiFilter] = useState<"SEMUA" | "TIDAK_HADIR" | "HADIR">("SEMUA");
  const [selectedSholatSlot, setSelectedSholatSlot] = useState<string | null>(null);
  const [isViolationModalOpen, setIsViolationModalOpen] = useState(false);
  const [violationModalIndex, setViolationModalIndex] = useState(0);
  const [sanggahanReason, setSanggahanReason] = useState("");
  const [isSubmittingSanggahan, setIsSubmittingSanggahan] = useState(false);
  const popupShownKeyRef = useRef<string>("");

  const sholatWaktu = ["Subuh", "Dhuha", "Dzuhur", "Ashar", "Maghrib", "Isya", "Tahajjud"] as const;
  const todayKey = useMemo(() => getWIBDate(new Date()), []);

  useEffect(() => {
    if (!selectedSantri || sayyiahRecords.length === 0) {
      setIsViolationModalOpen(false);
      return;
    }
    const seenIds = getSeenViolationIds(selectedSantri.id);
    const unseenIndex = sayyiahRecords.findIndex((r) => !seenIds.includes(r.id));
    if (unseenIndex === -1) return;
    const unseenId = sayyiahRecords[unseenIndex].id;
    const triggerKey = `${selectedSantri.id}:${unseenId}`;
    if (popupShownKeyRef.current === triggerKey) return;

    const allIds = sayyiahRecords.map((r) => r.id);
    const timer = setTimeout(() => {
      popupShownKeyRef.current = triggerKey;
      markViolationIdsSeen(selectedSantri.id, allIds);
      setViolationModalIndex(unseenIndex);
      setIsViolationModalOpen(true);
    }, 2000);

    return () => clearTimeout(timer);
  }, [selectedSantri, sayyiahRecords]);

  const todaySholatStatuses = useMemo(() => {
    if (!selectedSantri) return [];
    return sholatWaktu.map((waktu) => {
      const todayRec = studentAbsensi.find(
        (a) =>
          a.waktuSholat === waktu &&
          ((a.date || "").startsWith(todayKey) || (a.createdAt || "").toLowerCase().includes("hari ini"))
      );
      const lastRec = todayRec ? null : studentAbsensi.find((a) => a.waktuSholat === waktu) || null;
      return {
        waktu,
        status: todayRec ? todayRec.status : "Belum Absen",
        isToday: Boolean(todayRec),
        record: todayRec || null,
        lastRecord: lastRec
      };
    });
  }, [selectedSantri, studentAbsensi, todayKey]);

  const hadirSlotCount = todaySholatStatuses.filter((s) => s.status === "Hadir").length;

  const absensiStats = useMemo(() => {
    const hadir = studentAbsensi.filter((a) => a.status === "Hadir").length;
    const izin = studentAbsensi.filter((a) => a.status === "Izin").length;
    const sakit = studentAbsensi.filter((a) => a.status === "Sakit").length;
    const alpa = studentAbsensi.filter((a) => a.status === "Alpa").length;
    return { hadir, izin, sakit, alpa };
  }, [studentAbsensi]);

  const filteredAbsensi = useMemo(() => {
    if (absensiFilter === "TIDAK_HADIR") {
      return studentAbsensi.filter((a) => a.status !== "Hadir");
    }
    if (absensiFilter === "HADIR") {
      return studentAbsensi.filter((a) => a.status === "Hadir");
    }
    return studentAbsensi;
  }, [studentAbsensi, absensiFilter]);

  const activeSholatDetail = useMemo(
    () => todaySholatStatuses.find((s) => s.waktu === selectedSholatSlot) || null,
    [todaySholatStatuses, selectedSholatSlot]
  );

  const totalBonusHasanah = useMemo(
    () => hasanahRecords.reduce((acc, curr) => acc + (curr.score || 0), 0),
    [hasanahRecords]
  );

  const totalPenaltiSayyiah = useMemo(
    () => sayyiahRecords.reduce((acc, curr) => acc + Math.abs(curr.score || 0), 0),
    [sayyiahRecords]
  );

  const totalPoinKeaktifan = useMemo(
    () => childKeaktifan.reduce((acc, curr) => acc + (curr.poinApresiasi || 0), 0),
    [childKeaktifan]
  );

  const handleDownloadRapor = async () => {
    if (!selectedSantri || isDownloadingPdf) return;
    try {
      setIsDownloadingPdf(true);
      showToast("Menyiapkan rapor...", "info");
      await generateSantriPdf(selectedSantri, studentPenilaian, studentAbsensi, undefined, childKeaktifan);
      showToast("Rapor diunduh", "success");
    } catch {
      showToast("Gagal mengunduh", "error");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handlePreviewRapor = async () => {
    if (!selectedSantri) return;
    try {
      await previewSantriPdf(selectedSantri, studentPenilaian, studentAbsensi, undefined, childKeaktifan);
    } catch {
      showToast("Gagal membuka pratinjau PDF", "error");
    }
  };

  const activeViolation: PenilaianRecord | null =
    sayyiahRecords[violationModalIndex] || sayyiahRecords[0] || null;

  const sanggahanLimitHours = settings.sanggahanTimeLimitHours || 24;

  const isWithinSanggahanWindow = (rec: PenilaianRecord | null): boolean => {
    if (!rec || rec.type !== "SAYYIAH") return false;
    if (rec.dueProcessStatus === "DIBATALKAN" || rec.dueProcessStatus === "SANGGAHAN" || rec.sanggahanDecision) {
      return false;
    }
    const createdMs = parseWIBTimestamp(rec.rawCreatedAt || rec.createdAt);
    if (isNaN(createdMs)) return true;
    return Date.now() - createdMs <= sanggahanLimitHours * 3600 * 1000;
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

  const openViolationDetailAt = (idx: number) => {
    setViolationModalIndex(idx);
    setSanggahanReason("");
    if (selectedSantri && sayyiahRecords.length > 0) {
      markViolationIdsSeen(selectedSantri.id, sayyiahRecords.map((r) => r.id));
    }
    setIsViolationModalOpen(true);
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
        <>
          <div className="bg-white rounded-3xl p-4 shadow-md border border-[#E2EBF4] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                initials={selectedSantri.avatar}
                src={selectedSantri.avatarUrl}
                name={selectedSantri.name}
                gender={selectedSantri.gender}
                size="lg"
                variant={selectedSantri.gender === "Putri" ? "gold" : "primary"}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm sm:text-base font-bold text-[#172033] truncate">
                    {selectedSantri.name}
                  </h2>
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 ${
                      selectedSantri.gender === "Putri"
                        ? "bg-pink-50 text-pink-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    {selectedSantri.gender === "Putra" ? "L" : "P"}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] font-mono truncate">
                  {selectedSantri.nis} • {selectedSantri.class}
                  {selectedSantri.asrama ? ` • ${selectedSantri.asrama}` : ""}
                </p>
              </div>
            </div>

            <span
              className={`px-2.5 py-1 rounded-xl text-[10px] font-black border shrink-0 ${disciplineStatus?.bg} ${disciplineStatus?.color} border-current/20`}
            >
              {disciplineStatus?.label || "Aman"}
            </span>
          </div>

          {sayyiahRecords.length > 0 && (
            <div className="rounded-2xl px-3.5 py-3 bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#991B1B] truncate">
                    {sayyiahRecords.length} Pelanggaran (-{formatScore(totalPenaltiSayyiah)})
                  </p>
                  <p className="text-[10px] text-[#B91C1C] truncate">
                    {latestSayyiah?.indicatorText || latestSayyiah?.unsurName}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openViolationDetailAt(0)}
                  className="px-2.5 py-1.5 rounded-xl bg-white text-[#991B1B] border border-[#FECACA] text-[11px] font-bold cursor-pointer"
                >
                  Detail
                </button>
                {waContactUrl ? (
                  <a
                    href={waContactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-xl bg-[#B91C1C] text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>WA</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => showToast("Nomor kontak belum diatur admin", "info")}
                    className="px-2.5 py-1.5 rounded-xl bg-[#B91C1C] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>WA</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {settings?.popupActive && settings?.popupMessage && (
            <div className="rounded-2xl px-3.5 py-2.5 bg-[#FAF7EE] border border-[#C5A059]/40 flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[#A8833E] shrink-0" />
              <p className="text-[11px] text-[#172033] line-clamp-2">
                <strong>{settings.popupTitle || "Info"}:</strong> {settings.popupMessage}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-[#E2EBF4]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#64748B] uppercase">Skor</span>
                <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-[#1B4D3E] mt-1">
                {formatScore(selectedSantri.currentScore)}
              </div>
              <div className="w-full bg-[#EEF2F6] h-1 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-[#1B4D3E] h-full rounded-full"
                  style={{ width: `${Math.min(100, Math.max(10, selectedSantri.currentScore))}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("KEBAIKAN")}
              className="bg-white rounded-2xl p-3.5 shadow-sm border border-[#E2EBF4] text-left hover:border-[#065F46]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#64748B] uppercase">Kebaikan</span>
                <Award className="w-3.5 h-3.5 text-[#065F46]" />
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-[#065F46] mt-1">
                +{formatScore(totalBonusHasanah)}
              </div>
              <p className="text-[10px] text-[#64748B] mt-1">{hasanahRecords.length} catatan</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("PELANGGARAN")}
              className="bg-white rounded-2xl p-3.5 shadow-sm border border-[#E2EBF4] text-left hover:border-[#B91C1C]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#64748B] uppercase">Pelanggaran</span>
                <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-[#B91C1C] mt-1">
                -{formatScore(totalPenaltiSayyiah)}
              </div>
              <p className="text-[10px] text-[#64748B] mt-1">{sayyiahRecords.length} catatan</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("PRESENSI")}
              className="bg-white rounded-2xl p-3.5 shadow-sm border border-[#E2EBF4] text-left hover:border-[#A8833E]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#64748B] uppercase">Sholat</span>
                <Clock className="w-3.5 h-3.5 text-[#A8833E]" />
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-[#172033] mt-1">
                {hadirSlotCount}
                <span className="text-xs font-normal text-[#64748B]">/7</span>
              </div>
              <p className="text-[10px] text-[#A8833E] font-bold mt-1">
                Alpa: {absensiStats.alpa} • Izin: {absensiStats.izin + absensiStats.sakit}
              </p>
            </button>
          </div>

          <div className="bg-white rounded-3xl p-3.5 sm:p-4 shadow-sm border border-[#E2EBF4] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#1B4D3E]" />
                <h3 className="text-xs font-bold text-[#172033]">Sholat 7 Waktu</h3>
              </div>
              <span className="text-[10px] font-bold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                {hadirSlotCount}/7 Hadir
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {todaySholatStatuses.map((s) => {
                const isHadir = s.status === "Hadir";
                const isBelum = s.status === "Belum Absen";
                const isSelected = selectedSholatSlot === s.waktu;
                return (
                  <button
                    key={s.waktu}
                    type="button"
                    onClick={() => setSelectedSholatSlot(isSelected ? null : s.waktu)}
                    className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected ? "ring-2 ring-[#1B4D3E]" : ""
                    } ${
                      isHadir
                        ? "bg-[#ECFDF5]/60 border-[#A7F3D0] text-[#065F46]"
                        : isBelum
                        ? "bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]"
                        : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                    }`}
                  >
                    <div className="flex justify-center mb-0.5">
                      {s.waktu === "Tahajjud" || s.waktu === "Isya" || s.waktu === "Subuh" ? (
                        <Moon className="w-3 h-3 opacity-80" />
                      ) : (
                        <Sun className="w-3 h-3 opacity-80" />
                      )}
                    </div>
                    <p className="text-[10px] font-bold text-[#172033] truncate">{s.waktu}</p>
                    <p className="text-[9px] font-bold truncate">{s.status}</p>
                    {s.record?.date && (
                      <p className="text-[8px] opacity-75 truncate">{s.record.date}</p>
                    )}
                  </button>
                );
              })}
            </div>

            {activeSholatDetail && (
              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E2E8F0] text-[11px] flex items-center justify-between gap-2">
                {activeSholatDetail.record ? (
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-[#172033]">
                      Sholat {activeSholatDetail.waktu} Hari Ini: {activeSholatDetail.record.status}
                    </p>
                    <p className="text-[#64748B]">
                      Tanggal: {activeSholatDetail.record.date || todayKey} • Dicatat: {activeSholatDetail.record.createdAt} • Oleh: {activeSholatDetail.record.guruName || "Pengasuhan"}
                    </p>
                    {activeSholatDetail.record.notes && (
                      <p className="text-[#475569]">Catatan: {activeSholatDetail.record.notes}</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-[#172033]">
                      Sholat {activeSholatDetail.waktu} hari ini belum diabsen.
                    </p>
                    {activeSholatDetail.lastRecord ? (
                      <p className="text-[#64748B]">
                        Catatan terakhir: {activeSholatDetail.lastRecord.status} pada {activeSholatDetail.lastRecord.date || "-"} ({activeSholatDetail.lastRecord.createdAt}) • Oleh: {activeSholatDetail.lastRecord.guruName || "Pengasuhan"}
                      </p>
                    ) : (
                      <p className="text-[#64748B]">Belum ada riwayat absen sebelumnya untuk waktu ini.</p>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedSholatSlot(null)}
                  className="text-[#64748B] p-1 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Link
              href="/ortu/tahfidz"
              className="p-3 rounded-2xl bg-white border border-[#E2EBF4] hover:border-[#1B4D3E]/40 flex items-center justify-between gap-2 shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-[#1B4D3E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">Tahfidz</p>
                  <p className="text-[10px] text-[#64748B] truncate">{childTahfidz.length} setoran</p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
            </Link>

            <Link
              href="/ortu/perizinan"
              className="p-3 rounded-2xl bg-white border border-[#E2EBF4] hover:border-[#1B4D3E]/40 flex items-center justify-between gap-2 shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Ticket className="w-4 h-4 text-[#A8833E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">Perizinan</p>
                  <p className="text-[10px] text-[#64748B] truncate">{childPerizinan.length} izin</p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
            </Link>

            <Link
              href="/ortu/masukan"
              className="p-3 rounded-2xl bg-white border border-[#E2EBF4] hover:border-[#1B4D3E]/40 flex items-center justify-between gap-2 shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-[#1B4D3E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">Masukan</p>
                  <p className="text-[10px] text-[#64748B] truncate">{childFeedbacks.length} catatan</p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
            </Link>

            <Link
              href="/ortu/akun"
              className="p-3 rounded-2xl bg-white border border-[#E2EBF4] hover:border-[#1B4D3E]/40 flex items-center justify-between gap-2 shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <User className="w-4 h-4 text-[#A8833E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#172033] truncate">Akun</p>
                  <p className="text-[10px] text-[#64748B] truncate">Sandi & Profil</p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
            </Link>
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-[#E2EBF4] overflow-hidden">
            <div className="flex items-center border-b border-[#E2EBF4] bg-[#F8FAFC] overflow-x-auto p-1.5 gap-1">
              {(["RINGKASAN", "KEBAIKAN", "PELANGGARAN", "PRESENSI", "KEAKTIFAN", "NILAI", "RAPOR"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                    activeTab === tab
                      ? tab === "PELANGGARAN"
                        ? "bg-[#B91C1C] text-white"
                        : "bg-[#1B4D3E] text-white"
                      : "text-[#64748B] hover:text-[#172033]"
                  }`}
                >
                  {tab === "RINGKASAN" && "Ringkasan"}
                  {tab === "KEBAIKAN" && `Kebaikan (${hasanahRecords.length})`}
                  {tab === "PELANGGARAN" && `Pelanggaran (${sayyiahRecords.length})`}
                  {tab === "PRESENSI" && `Presensi (${studentAbsensi.length})`}
                  {tab === "KEAKTIFAN" && `Keaktifan (${childKeaktifan.length})`}
                  {tab === "NILAI" && `Nilai Materi (${childNilaiMateri.length})`}
                  {tab === "RAPOR" && "Rapor Mental"}
                </button>
              ))}
            </div>

            <div className="p-3.5 sm:p-5">
              {activeTab === "RINGKASAN" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
                      <span className="text-[10px] text-[#64748B] font-bold block">Asrama & Kamar</span>
                      <p className="font-bold text-[#172033] truncate mt-0.5">
                        {selectedSantri.kamar || "-"} • {selectedSantri.asrama || "Pusat"}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
                      <span className="text-[10px] text-[#64748B] font-bold block">Musyrif</span>
                      <div className="flex items-center justify-between gap-1 mt-0.5">
                        <span className="font-bold text-[#172033] truncate">
                          {selectedSantri.musyrifName || "Pembina"}
                        </span>
                        {waContactUrl ? (
                          <a
                            href={waContactUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-bold text-[#065F46] flex items-center gap-0.5 shrink-0"
                          >
                            <PhoneCall className="w-3 h-3" /> WA
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => showToast("Nomor kontak belum diatur admin", "info")}
                            className="text-[10px] font-bold text-[#065F46] flex items-center gap-0.5 shrink-0 cursor-pointer"
                          >
                            <PhoneCall className="w-3 h-3" /> WA
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="p-2.5 rounded-2xl bg-[#ECFDF5]/60 border border-[#A7F3D0]">
                      <span className="text-[10px] text-[#065F46] block">Hadir Sholat</span>
                      <strong className="font-mono text-sm text-[#065F46]">
                        {selectedSantri.totalHadir ?? absensiStats.hadir}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200">
                      <span className="text-[10px] text-amber-800 block">Izin / Sakit</span>
                      <strong className="font-mono text-sm text-amber-800">
                        {absensiStats.izin + absensiStats.sakit}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-red-50 border border-red-200">
                      <span className="text-[10px] text-[#991B1B] block">Alpa</span>
                      <strong className="font-mono text-sm text-[#991B1B]">
                        {selectedSantri.totalAlpa ?? absensiStats.alpa}
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl border border-[#E2EBF4] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-[#1B4D3E] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#172033] truncate">Rapor Mental & Keaktifan</p>
                        <p className="text-[10px] text-[#64748B]">Akhlak, absensi, dan {childKeaktifan.length} kegiatan</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handlePreviewRapor}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF7EE] text-[#1B4D3E] border border-[#C5A059]/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#A8833E]" />
                        <span>Lihat</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadRapor}
                        disabled={isDownloadingPdf}
                        className="px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isDownloadingPdf ? "..." : "Unduh"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "KEBAIKAN" && (
                <div className="space-y-2">
                  {hasanahRecords.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#94A3B8]">Belum ada catatan kebaikan.</p>
                  ) : (
                    hasanahRecords.map((item) => (
                      <div key={item.id} className="p-3 rounded-2xl border border-[#E2EBF4] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#172033] truncate">
                            {item.indicatorText || item.unsurName}
                          </p>
                          <p className="text-[10px] text-[#64748B]">
                            {item.guruName || "Pembina"} • {item.createdAt}
                          </p>
                          {item.notes && <p className="text-[11px] text-[#475569] mt-0.5">{item.notes}</p>}
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#ECFDF5] text-[#065F46] shrink-0">
                          +{formatScore(item.score)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "PELANGGARAN" && (
                <div className="space-y-2.5">
                  {sayyiahRecords.length === 0 ? (
                    <div className="py-8 text-center space-y-1">
                      <CheckCheck className="w-7 h-7 text-[#065F46] mx-auto opacity-70" />
                      <p className="text-xs font-bold text-[#065F46]">Nihil Pelanggaran</p>
                    </div>
                  ) : (
                    sayyiahRecords.map((item, idx) => (
                      <div key={item.id} className="p-3 rounded-2xl border border-red-200 bg-red-50/40 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#172033]">
                              {item.indicatorText || item.unsurName}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-[#64748B]">
                              <span className="inline-flex items-center gap-0.5">
                                <Calendar className="w-3 h-3 text-[#B91C1C]" />
                                {item.incidentDate ? formatWIBDate(item.incidentDate, "short") : item.createdAt}
                                {item.incidentTime ? ` (${item.incidentTime})` : ""}
                              </span>
                              {item.location && (
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3 text-[#B91C1C]" />
                                  {item.location}
                                </span>
                              )}
                              {item.witnessName && (
                                <span className="inline-flex items-center gap-0.5">
                                  <UserCheck className="w-3 h-3 text-[#B91C1C]" />
                                  Saksi: {item.witnessName}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#B91C1C] text-white shrink-0">
                            -{formatScore(Math.abs(item.score))}
                          </span>
                        </div>

                        {item.notes && <p className="text-[11px] text-[#475569]">&quot;{item.notes}&quot;</p>}

                        {item.proofUrl && (
                          <div className="rounded-xl overflow-hidden border border-red-200 bg-white">
                            {isVideoProof(item.proofUrl, item.proofFileName) ? (
                              <video
                                src={item.proofUrl}
                                controls
                                playsInline
                                className="w-full max-h-52 bg-black"
                              />
                            ) : (
                              <img
                                src={item.proofUrl}
                                alt={item.proofFileName || "Bukti pelanggaran"}
                                className="w-full max-h-52 object-contain bg-slate-50"
                              />
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                          <span>Dicatat: {item.guruName || "Guru BK"}</span>
                          <button
                            type="button"
                            onClick={() => openViolationDetailAt(idx)}
                            className="font-bold text-[#991B1B] underline cursor-pointer"
                          >
                            Buka Detail Lengkap
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "PRESENSI" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    <div className="p-2 rounded-xl bg-[#ECFDF5] text-[#065F46]">
                      <span className="block font-medium">Hadir</span>
                      <strong className="text-sm font-mono">{absensiStats.hadir}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-50 text-amber-800">
                      <span className="block font-medium">Izin</span>
                      <strong className="text-sm font-mono">{absensiStats.izin}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-blue-50 text-blue-800">
                      <span className="block font-medium">Sakit</span>
                      <strong className="text-sm font-mono">{absensiStats.sakit}</strong>
                    </div>
                    <div className="p-2 rounded-xl bg-red-50 text-[#991B1B]">
                      <span className="block font-medium">Alpa</span>
                      <strong className="text-sm font-mono">{absensiStats.alpa}</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(["SEMUA", "TIDAK_HADIR", "HADIR"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setAbsensiFilter(f)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          absensiFilter === f
                            ? "bg-[#1B4D3E] text-white border-[#1B4D3E]"
                            : "bg-white text-[#64748B] border-[#E2E8F0]"
                        }`}
                      >
                        {f === "SEMUA" && "Semua"}
                        {f === "TIDAK_HADIR" && "Tidak Hadir (Alpa/Izin/Sakit)"}
                        {f === "HADIR" && "Hadir"}
                      </button>
                    ))}
                  </div>

                  {filteredAbsensi.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#94A3B8]">Belum ada rekaman presensi.</p>
                  ) : (
                    filteredAbsensi.slice(0, 40).map((item) => (
                      <div key={item.id} className="p-3 rounded-2xl border border-[#E2EBF4] flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-bold text-[#172033]">
                            Sholat {item.waktuSholat || "Wajib"}
                          </p>
                          <p className="text-[10px] text-[#64748B]">
                            Tanggal: {item.date || "-"} • Jam Catat: {item.createdAt}
                          </p>
                          <p className="text-[10px] text-[#64748B]">
                            Petugas: {item.guruName || "Pengasuhan"}
                            {item.scoreImpact ? ` • Dampak Skor: ${item.scoreImpact > 0 ? "+" : ""}${formatScore(item.scoreImpact)}` : ""}
                          </p>
                          {item.notes && (
                            <p className="text-[11px] text-[#475569] italic">&quot;{item.notes}&quot;</p>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            item.status === "Hadir"
                              ? "bg-[#ECFDF5] text-[#065F46]"
                              : item.status === "Alpa"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "KEAKTIFAN" && (
                <div className="space-y-2.5">
                  {childKeaktifan.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#94A3B8]">
                      Belum ada catatan keaktifan atau kegiatan yang diikuti santri.
                    </p>
                  ) : (
                    childKeaktifan.map((item) => (
                      <div key={item.id} className="p-3 rounded-2xl border border-[#E2EBF4] bg-[#FAF7F2]/60 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[#1B4D3E]">{item.namaKegiatan}</p>
                          {item.poinApresiasi > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                              +{item.poinApresiasi} Poin
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[#475569] font-semibold">
                            {item.kategori}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] font-semibold">
                            {item.peran} • {item.tingkat}
                          </span>
                        </div>
                        {item.catatan && <p className="text-[11px] text-[#475569]">{item.catatan}</p>}
                        <p className="text-[10px] text-[#94A3B8]">
                          {item.tanggal || item.createdAt} {item.pembinaName ? `• ${item.pembinaName}` : ""}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "NILAI" && (
                <div className="space-y-2.5">
                  {childNilaiMateri.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#94A3B8]">
                      Belum ada nilai materi kepesantrenan yang diinput untuk santri.
                    </p>
                  ) : (
                    <>
                      <div className="p-3 rounded-2xl bg-[#ECFDF5]/60 border border-[#A7F3D0] flex items-center justify-between text-xs">
                        <span className="font-bold text-[#065F46]">
                          Rata-rata ({childNilaiMateri.length} Sub Materi)
                        </span>
                        <span className="font-mono font-black text-[#1B4D3E] text-sm">
                          {(
                            childNilaiMateri.reduce((acc, item) => acc + Number(item.nilai || 0), 0) /
                            childNilaiMateri.length
                          ).toFixed(1)}
                        </span>
                      </div>
                      {childNilaiMateri.map((item) => (
                        <div key={item.id} className="p-3 rounded-2xl border border-[#E2EBF4] bg-[#F8FAFC] space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#172033]">{item.subMateri || item.materi}</p>
                              <p className="text-[10px] text-[#64748B]">
                                {item.materi} {item.semester ? `• ${item.semester}` : ""}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="px-2 py-0.5 rounded-full text-xs font-mono font-black bg-[#1B4D3E] text-white">
                                {Number(item.nilai || 0).toFixed(1).replace(/\.0$/, "")}
                              </span>
                              {item.predikat && (
                                <p className="text-[10px] font-bold text-[#A8833E] mt-0.5">{item.predikat}</p>
                              )}
                            </div>
                          </div>
                          {item.catatan && <p className="text-[11px] text-[#475569] italic">&quot;{item.catatan}&quot;</p>}
                          {item.guruName && (
                            <p className="text-[10px] text-[#94A3B8]">Pengampu: {item.guruName}</p>
                          )}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {activeTab === "RAPOR" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4]">
                      <span className="text-[10px] text-[#64748B] block">Skor Mental & Adab</span>
                      <strong className="font-mono text-[#1B4D3E] text-base">
                        {formatScore(selectedSantri.currentScore)}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4]">
                      <span className="text-[10px] text-[#64748B] block">Hadir Sholat</span>
                      <strong className="text-[#065F46]">{selectedSantri.totalHadir ?? absensiStats.hadir}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4]">
                      <span className="text-[10px] text-[#64748B] block">Alpa</span>
                      <strong className="text-[#B91C1C]">{selectedSantri.totalAlpa ?? absensiStats.alpa}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4]">
                      <span className="text-[10px] text-[#64748B] block">Status</span>
                      <strong className="text-[#172033]">{disciplineStatus?.label || "Aman"}</strong>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-[#E2EBF4] bg-[#FAF7F2]/60 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-[#A8833E]" />
                        <h4 className="text-xs font-bold text-[#172033]">Keaktifan Siswa</h4>
                      </div>
                      <span className="text-[10px] font-bold text-[#1B4D3E]">
                        {childKeaktifan.length} Kegiatan • +{totalPoinKeaktifan} Poin
                      </span>
                    </div>

                    {childKeaktifan.length === 0 ? (
                      <p className="text-[11px] text-[#64748B]">
                        Belum ada catatan kegiatan / ekstrakurikuler yang diinput oleh Guru BK.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {childKeaktifan.map((k) => (
                          <div
                            key={k.id}
                            className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#172033] truncate">{k.namaKegiatan}</p>
                              <p className="text-[10px] text-[#64748B] truncate">
                                {k.kategori} • {k.peran} ({k.tingkat}) • {k.tanggal}
                              </p>
                            </div>
                            <span className="text-[10px] font-bold text-[#065F46] shrink-0">
                              +{k.poinApresiasi || 0}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handlePreviewRapor}
                      className="w-full py-2.5 rounded-xl bg-[#FAF7EE] text-[#1B4D3E] border border-[#C5A059]/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#A8833E]" />
                      <span>Lihat PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadRapor}
                      disabled={isDownloadingPdf}
                      className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isDownloadingPdf ? "Menyiapkan..." : "Unduh PDF"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {isViolationModalOpen && activeViolation && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#FECACA] w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-4 py-3 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-5 h-5 text-[#B91C1C] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#991B1B] truncate">
                    Detail Pelanggaran Santri
                  </p>
                  {sayyiahRecords.length > 1 && (
                    <p className="text-[10px] text-[#B91C1C]">
                      Catatan {violationModalIndex + 1} dari {sayyiahRecords.length}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsViolationModalOpen(false)}
                className="p-1.5 rounded-xl text-[#991B1B] hover:bg-red-100 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#172033]">
                    {activeViolation.indicatorText || activeViolation.unsurName}
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {activeViolation.category} {activeViolation.tingkat ? `• ${activeViolation.tingkat}` : ""}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-black bg-[#B91C1C] text-white shrink-0">
                  -{formatScore(Math.abs(activeViolation.score))}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#FAF7F2] p-3 rounded-2xl border border-[#E2E8F0]">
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
                        className="w-full max-h-60 bg-black"
                      />
                    ) : (
                      <img
                        src={activeViolation.proofUrl}
                        alt={activeViolation.proofFileName || "Bukti pelanggaran"}
                        className="w-full max-h-60 object-contain"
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
                <div className="p-3 rounded-2xl bg-[#FAF7EE] border border-[#C5A059]/40 space-y-2">
                  <span className="text-[10px] font-bold text-[#854D0E] block">
                    Hak Sanggah Wali Santri (Maks. {sanggahanLimitHours} Jam)
                  </span>
                  <textarea
                    rows={2}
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
                    disabled={violationModalIndex <= 0}
                    onClick={() => {
                      setSanggahanReason("");
                      setViolationModalIndex((i) => Math.max(0, i - 1));
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#E2E8F0] text-[11px] font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={violationModalIndex >= sayyiahRecords.length - 1}
                    onClick={() => {
                      setSanggahanReason("");
                      setViolationModalIndex((i) => Math.min(sayyiahRecords.length - 1, i + 1));
                    }}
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
                <button
                  type="button"
                  onClick={() => setIsViolationModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#475569] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </OrtuShell>
  );
}
