"use client";

import React, { useState, useMemo } from "react";
import { Ticket, Plus, Calendar, QrCode, X, Lock, AlertTriangle } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { PerizinanRecord } from "@/lib/mock-data";
import { QrPassCard } from "@/components/QrPassCard";
import { OrtuShell } from "@/components/OrtuShell";
import { useOrtuSantri } from "@/lib/use-ortu-santri";
import { formatLockDateTimeID, getSambanganStatusBadgeClass, isGlobalIzinLocked, isSantriIzinLocked } from "@/lib/perizinan-lock";
import { getWIBDate } from "@/lib/date-utils";
import { IzinAttachmentPreview, IzinAttachmentUploader } from "@/components/IzinAttachments";

export default function OrtuPerizinanPage() {
  const { currentUser, addPerizinan, addSambangan, settings, showToast } = useMizan();
  const {
    isClient,
    selectedSantri,
    setSelectedSantriId,
    selectSantri,
    clearSelection,
    childPerizinan,
    childSambangan
  } = useOrtuSantri();

  const [activeForm, setActiveForm] = useState<"NONE" | "IZIN" | "SAMBANG">("NONE");
  const [selectedQrRecord, setSelectedQrRecord] = useState<PerizinanRecord | null>(null);
  const [izinJenis, setIzinJenis] = useState("Pulang");
  const [izinAlasan, setIzinAlasan] = useState("");
  const [izinKeluar, setIzinKeluar] = useState("");
  const [izinKembali, setIzinKembali] = useState("");
  const [izinBuktiUrl, setIzinBuktiUrl] = useState("");
  const [sambangTanggal, setSambangTanggal] = useState("");
  const [sambangSesi, setSambangSesi] = useState("Sesi Pagi (09:00 - 11:30)");
  const [sambangPengunjung, setSambangPengunjung] = useState(2);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const globalLock = useMemo(
    () => isGlobalIzinLocked(settings, selectedSantri?.gender),
    [settings, selectedSantri?.gender]
  );
  const santriLock = useMemo(
    () => isSantriIzinLocked(selectedSantri),
    [selectedSantri]
  );
  const isIzinLocked = globalLock.locked || santriLock.locked;

  const handlePengajuanIzin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri || !izinKeluar || !izinKembali || !izinAlasan || isIzinLocked) return;
    if (new Date(izinKembali).getTime() < new Date(izinKeluar).getTime()) {
      showToast("Tanggal kembali tidak boleh lebih awal dari tanggal keluar", "error");
      return;
    }
    setIsSubmitting(true);
    const res = await addPerizinan({
      santriId: selectedSantri.id,
      santriName: selectedSantri.name,
      santriClass: selectedSantri.class,
      gender: selectedSantri.gender,
      jenisIzin: izinJenis,
      alasan: izinAlasan,
      tglKeluar: izinKeluar,
      tglKembali: izinKembali,
      buktiSuratUrl: izinBuktiUrl,
      diajukanOleh: currentUser?.name && currentUser.name !== "Tamu" ? currentUser.name : (selectedSantri.waliName || "Wali Santri")
    });
    setIsSubmitting(false);
    if (res.success) {
      setActiveForm("NONE");
      setIzinAlasan("");
      setIzinKeluar("");
      setIzinKembali("");
      setIzinBuktiUrl("");
    }
  };

  const handlePengajuanSambang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri || !sambangTanggal) return;
    if (sambangTanggal < getWIBDate(new Date())) {
      showToast("Tanggal mudif / kunjungan tidak boleh lebih awal dari hari ini", "error");
      return;
    }
    setIsSubmitting(true);
    const res = await addSambangan({
      santriId: selectedSantri.id,
      santriName: selectedSantri.name,
      gender: selectedSantri.gender,
      waliName: currentUser?.name && currentUser.name !== "Tamu" ? currentUser.name : (selectedSantri.waliName || "Wali Santri"),
      tanggalSambang: sambangTanggal,
      sesiWaktu: sambangSesi,
      jumlahPengunjung: Number(sambangPengunjung) || 2
    });
    setIsSubmitting(false);
    if (res.success) {
      setActiveForm("NONE");
      setSambangTanggal("");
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
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/30 flex items-center justify-center text-[#A8833E]">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-[#172033]">Perizinan & Mudif / Kunjungan</h1>
                <p className="text-[11px] text-[#64748B]">{selectedSantri.name} • {selectedSantri.class}</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={isIzinLocked}
                onClick={() => setActiveForm(activeForm === "IZIN" ? "NONE" : "IZIN")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 ${
                  isIzinLocked
                    ? "bg-rose-100 text-rose-700 cursor-not-allowed opacity-80"
                    : "bg-[#1B4D3E] text-white cursor-pointer"
                }`}
              >
                {isIzinLocked ? <Lock className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{isIzinLocked ? "Izin Dikunci" : "Izin"}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveForm(activeForm === "SAMBANG" ? "NONE" : "SAMBANG")}
                className="px-3 py-1.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] text-[#172033] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-[#A8833E]" />
                <span>Mudif / Kunjungan</span>
              </button>
            </div>
          </div>

          {isIzinLocked && (
            <div className="p-4 rounded-3xl bg-rose-50/95 border border-rose-200 flex items-start gap-3 text-xs text-rose-900 shadow-xs">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Pengajuan Izin Santri Sedang Ditutup</p>
                {globalLock.locked && (
                  <p className="text-[11px] text-rose-800">
                    <span className="font-semibold">Kebijakan Pondok:</span> {globalLock.reason} • Otomatis terbuka pada{" "}
                    <span className="font-bold">{formatLockDateTimeID(globalLock.until)}</span>.
                  </p>
                )}
                {santriLock.locked && (
                  <p className="text-[11px] text-rose-800">
                    <span className="font-semibold">Pembatasan Santri:</span> {santriLock.reason} • Terbuka otomatis pada{" "}
                    <span className="font-bold">{formatLockDateTimeID(santriLock.until)}</span>.
                  </p>
                )}
              </div>
            </div>
          )}

          {activeForm === "IZIN" && !isIzinLocked && (
            <form onSubmit={handlePengajuanIzin} className="bg-white rounded-3xl p-4 shadow-sm border border-[#1B4D3E]/30 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#172033]">Ajukan Izin</h2>
                <button type="button" onClick={() => setActiveForm("NONE")} className="p-1 text-[#64748B] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <select
                value={izinJenis}
                onChange={(e) => setIzinJenis(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] font-semibold text-[#172033]"
              >
                <option value="Pulang">Pulang ke Rumah</option>
                <option value="Sakit">Berobat Luar</option>
                <option value="Acara Pondok / Lomba">Dispensasi</option>
                <option value="Keluar Sebentar">Keluar Sebentar</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={izinKeluar}
                  onChange={(e) => setIzinKeluar(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                />
                <input
                  type="date"
                  required
                  value={izinKembali}
                  onChange={(e) => setIzinKembali(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                />
              </div>
              <textarea
                rows={2}
                required
                placeholder="Alasan izin..."
                value={izinAlasan}
                onChange={(e) => setIzinAlasan(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
              />
              <IzinAttachmentUploader value={izinBuktiUrl} onChange={setIzinBuktiUrl} />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Mengirim..." : "Kirim Izin"}
              </button>
            </form>
          )}

          {activeForm === "SAMBANG" && (
            <form onSubmit={handlePengajuanSambang} className="bg-white rounded-3xl p-4 shadow-sm border border-[#C5A059]/40 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#172033]">Jadwal Mudif / Kunjungan</h2>
                <button type="button" onClick={() => setActiveForm("NONE")} className="p-1 text-[#64748B] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  min={getWIBDate(new Date())}
                  value={sambangTanggal}
                  onChange={(e) => setSambangTanggal(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={sambangPengunjung}
                  onChange={(e) => setSambangPengunjung(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] text-[#172033]"
                />
              </div>
              <select
                value={sambangSesi}
                onChange={(e) => setSambangSesi(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] font-semibold text-[#172033]"
              >
                <option value="Sesi Pagi (09:00 - 11:30)">Sesi Pagi (09:00 - 11:30)</option>
                <option value="Sesi Siang (13:30 - 16:30)">Sesi Siang (13:30 - 16:30)</option>
              </select>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-[#1B4D3E] text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan Jadwal"}
              </button>
            </form>
          )}

          {selectedQrRecord && (
            <div className="bg-white rounded-3xl p-4 shadow-md border border-[#E2EBF4] space-y-2">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedQrRecord(null)}
                  className="text-xs font-bold text-[#64748B] flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4" /> Tutup QR
                </button>
              </div>
              <QrPassCard record={selectedQrRecord} />
            </div>
          )}

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-2.5">
            <h2 className="text-xs font-bold text-[#172033] uppercase">Riwayat Perizinan ({childPerizinan.length})</h2>
            {childPerizinan.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A3B8]">Belum ada riwayat izin</p>
            ) : (
              childPerizinan.map((p) => (
                <div key={p.id} className="p-3 rounded-2xl border border-[#E2EBF4] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#172033]">{p.jenisIzin}</p>
                      <p className="text-[10px] text-[#64748B]">{p.tglKeluar} - {p.tglKembali}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      p.status === "DISETUJUI"
                        ? "bg-emerald-100 text-emerald-800"
                        : p.status === "MENUNGGU"
                        ? "bg-yellow-100 text-yellow-800"
                        : "bg-slate-100 text-slate-700"
                    }`}>
                      {p.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569]">{p.alasan}</p>
                  <IzinAttachmentPreview value={p.buktiSuratUrl} />
                  {p.qrCodeToken && (p.status === "DISETUJUI" || p.status === "BERJALAN") && (
                    <button
                      type="button"
                      onClick={() => setSelectedQrRecord(p)}
                      className="text-[11px] font-bold text-[#1B4D3E] flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Lihat QR Gerbang
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-2.5">
            <h2 className="text-xs font-bold text-[#172033] uppercase">Jadwal Mudif / Kunjungan ({childSambangan.length})</h2>
            {childSambangan.length === 0 ? (
              <p className="py-5 text-center text-xs text-[#94A3B8]">Belum ada jadwal mudif / kunjungan</p>
            ) : (
              childSambangan.map((s) => (
                <div key={s.id} className="p-3 rounded-2xl border border-[#E2EBF4] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#172033]">{s.tanggalSambang}</p>
                    <p className="text-[10px] text-[#64748B]">{s.sesiWaktu} • {s.jumlahPengunjung} orang</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${getSambanganStatusBadgeClass(s.status)}`}>
                    {s.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </OrtuShell>
  );
}
