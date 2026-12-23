"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Download,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  HardDrive,
  CloudUpload,
  Search,
  RotateCcw,
  ShieldCheck,
  X
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card, CardSub } from "@/components/ui/Card";
import { formatWIBDateTime } from "@/lib/date-utils";
import {
  exportOfflineQueueExcel,
  getOfflineCategoryLabel,
  OfflineQueueItem
} from "@/lib/offline-queue";

const SUPPORTED_OFFLINE_MODULES = [
  "Absensi Sholat 7 Waktu",
  "Penilaian Sikap (Hasanah & Sayyi'ah)",
  "Absensi KBM KMI & Jurnal",
  "Penilaian Akademik KMI",
  "Izin Sekolah KMI",
  "Setoran Tahfidz",
  "Rekam Poskestren / Kesehatan",
  "Keaktifan Santri",
  "Catatan Musyrif Kamar"
];

export default function SinkronisasiOfflinePage() {
  const {
    isOnline,
    isDbConnected,
    offlineQueue,
    pendingSyncCount,
    failedSyncCount,
    isSyncingQueue,
    lastSyncedAt,
    lastCacheSavedAt,
    syncOfflineQueue,
    retryOfflineItem,
    removeOfflineItem,
    clearFailedOfflineItems,
    clearAllOfflineItems,
    warmOfflineCache,
    showToast
  } = useMizan();

  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "FAILED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isWarmingCache, setIsWarmingCache] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{ usedMb: string; quotaMb: string } | null>(null);
  const [swActive, setSwActive] = useState<boolean>(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        setSwActive(Boolean(reg && (reg.active || reg.waiting)));
      }).catch(() => setSwActive(false));
    }
    if ("storage" in navigator && typeof navigator.storage.estimate === "function") {
      navigator.storage.estimate().then((est) => {
        const usage = est.usage || 0;
        const quota = est.quota || 0;
        setStorageInfo({
          usedMb: (usage / (1024 * 1024)).toFixed(2),
          quotaMb: quota > 0 ? (quota / (1024 * 1024)).toFixed(0) : "-"
        });
      }).catch(() => void 0);
    }
  }, [offlineQueue.length, lastCacheSavedAt]);

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return offlineQueue.filter((item) => {
      if (statusFilter === "PENDING" && item.status !== "PENDING" && item.status !== "SYNCING") {
        return false;
      }
      if (statusFilter === "FAILED" && item.status !== "FAILED") {
        return false;
      }
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        getOfflineCategoryLabel(item.category).toLowerCase().includes(q) ||
        item.actorName.toLowerCase().includes(q) ||
        item.lastError.toLowerCase().includes(q)
      );
    });
  }, [offlineQueue, statusFilter, searchQuery]);

  const handleManualSync = async () => {
    if (!isOnline) {
      showToast("Perangkat masih offline. Hubungkan internet terlebih dahulu.", "error");
      return;
    }
    const res = await syncOfflineQueue();
    if (res.synced === 0 && res.failed === 0 && res.remaining === 0) {
      showToast("Tidak ada antrean yang perlu disinkronkan", "info");
    }
  };

  const handleWarmCache = async () => {
    if (!isOnline) {
      showToast("Sambungkan internet terlebih dahulu untuk memperbarui cache offline.", "error");
      return;
    }
    setIsWarmingCache(true);
    try {
      await warmOfflineCache();
    } finally {
      setIsWarmingCache(false);
    }
  };

  const handleExportExcel = () => {
    if (offlineQueue.length === 0) {
      showToast("Antrean kosong, tidak ada data untuk diekspor", "info");
      return;
    }
    exportOfflineQueueExcel(offlineQueue);
    showToast("Backup antrean offline diunduh (.xlsx)", "success");
  };

  const renderStatusBadge = (item: OfflineQueueItem) => {
    if (item.status === "SYNCING") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
          <RefreshCw className="w-3 h-3 animate-spin" />
          Mengirim
        </span>
      );
    }
    if (item.status === "FAILED") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
          <AlertTriangle className="w-3 h-3" />
          Gagal
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        <Clock className="w-3 h-3" />
        Menunggu
      </span>
    );
  };

  return (
    <RoleShell>
      <div className="w-full space-y-5 pb-32">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-serif font-black text-[#172033] dark:text-slate-100">
                Mode Offline & Antrean Sinkronisasi PWA
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                  isOnline
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                    : "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                }`}
              >
                {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {isOnline ? "Terhubung (Online)" : "Mode Luar Jaringan (Offline)"}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
              Input absensi & penilaian tetap aman disimpan di penyimpanan lokal (IndexedDB) saat sinyal tidak stabil dan otomatis terkirim saat online.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncingQueue || !isOnline || offlineQueue.length === 0}
              className="px-3.5 py-2 rounded-2xl bg-[#1B4D3E] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm hover:bg-[#153e32] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingQueue ? "animate-spin" : ""}`} />
              <span>{isSyncingQueue ? "Menyinkronkan..." : "Sinkronkan Sekarang"}</span>
            </button>

            <button
              type="button"
              onClick={handleWarmCache}
              disabled={isWarmingCache || !isOnline}
              className="px-3.5 py-2 rounded-2xl bg-[#FAF7EE] dark:bg-slate-800 border border-[#C5A059]/40 dark:border-slate-700 text-[#854D0E] dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 hover:bg-[#FEFCE8] dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <HardDrive className={`w-3.5 h-3.5 ${isWarmingCache ? "animate-pulse" : ""}`} />
              <span>{isWarmingCache ? "Menyiapkan..." : "Siapkan Cache Offline"}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={offlineQueue.length === 0}
              className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-emerald-400" />
              <span>Ekspor (.xlsx)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <CardSub className="p-4">
            <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">Antrean Menunggu</span>
              <CloudUpload className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black font-mono text-[#172033] dark:text-slate-100">
              {pendingSyncCount}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
              Otomatis terkirim saat sinyal kembali
            </p>
          </CardSub>

          <CardSub className="p-4">
            <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">Perlu Ditinjau</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
              {failedSyncCount}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
              Item ditolak validasi server
            </p>
          </CardSub>

          <CardSub className="p-4">
            <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">Snapshot Data Lokal</span>
              <HardDrive className="w-4 h-4 text-[#1B4D3E] dark:text-emerald-400" />
            </div>
            <div className="text-sm font-black font-mono text-[#1B4D3E] dark:text-emerald-400 mt-1 truncate">
              {lastCacheSavedAt ? formatWIBDateTime(lastCacheSavedAt) : "Belum tersimpan"}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
              {storageInfo ? `Terpakai ${storageInfo.usedMb} MB • ` : ""}
              {swActive ? "PWA Cache Aktif" : "IndexedDB Aktif"}
            </p>
          </CardSub>

          <CardSub className="p-4">
            <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider">Sinkronisasi Terakhir</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-sm font-black font-mono text-[#172033] dark:text-slate-100 mt-1 truncate">
              {lastSyncedAt ? formatWIBDateTime(lastSyncedAt) : "Belum ada riwayat"}
            </div>
            <p className="text-[10px] text-[#64748B] dark:text-slate-400 mt-1">
              Server DB: {isDbConnected ? "Tersambung" : "Mode Cache Lokal"}
            </p>
          </CardSub>
        </div>

        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E2EBF4] dark:border-slate-800">
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#EEF2F6] dark:bg-slate-800 self-start">
              {(
                [
                  { key: "ALL", label: `Semua (${offlineQueue.length})` },
                  { key: "PENDING", label: `Menunggu (${pendingSyncCount})` },
                  { key: "FAILED", label: `Gagal (${failedSyncCount})` }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === tab.key
                      ? "bg-[#1B4D3E] text-white shadow-xs"
                      : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari modul, santri, atau error..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#1B4D3E]"
                />
              </div>

              {failedSyncCount > 0 && (
                <button
                  type="button"
                  onClick={() => void clearFailedOfflineItems()}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  Hapus Gagal
                </button>
              )}

              {offlineQueue.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 cursor-pointer"
                >
                  Kosongkan
                </button>
              )}
            </div>
          </div>

          {filteredQueue.length === 0 ? (
            <div className="py-12 text-center space-y-2 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-dashed border-[#CBD5E1] dark:border-slate-700">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B4D3E] dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#172033] dark:text-slate-100">
                {offlineQueue.length === 0
                  ? "Semua Data Sudah Tersinkronisasi"
                  : "Tidak ada antrean yang cocok dengan filter"}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
                Saat jaringan terputus di area asrama atau masjid, setiap absensi dan penilaian akan otomatis masuk ke daftar antrean ini dan dikirim ulang tanpa duplikasi.
              </p>
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="offline-queue-caption"
              className="overflow-x-auto rounded-2xl border border-[#E2EBF4] dark:border-slate-800"
            >
              <table className="w-full text-left border-collapse min-w-[680px]">
                <caption id="offline-queue-caption" className="sr-only">
                  Daftar Antrean Sinkronisasi Offline MIZAN
                </caption>
                <thead className="bg-[#FAF7EE] dark:bg-slate-800/90 sticky top-0 z-10">
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-300 border-b border-[#E2EBF4] dark:border-slate-700">
                    <th className="py-3 px-3.5">Status</th>
                    <th className="py-3 px-3.5">Modul & Ringkasan</th>
                    <th className="py-3 px-3.5">Petugas</th>
                    <th className="py-3 px-3.5">Waktu Input (WIB)</th>
                    <th className="py-3 px-3.5">Percobaan</th>
                    <th className="py-3 px-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EBF4] dark:divide-slate-800 text-xs">
                  {filteredQueue.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#FAF7EE]/50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3.5 align-top whitespace-nowrap">
                        {renderStatusBadge(item)}
                      </td>
                      <td className="py-3 px-3.5 align-top">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#A8833E] dark:text-amber-400">
                          {getOfflineCategoryLabel(item.category)}
                        </span>
                        <p className="font-bold text-[#172033] dark:text-slate-100 mt-0.5">
                          {item.label}
                        </p>
                        {item.lastError && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 font-medium">
                            Catatan: {item.lastError}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3.5 align-top whitespace-nowrap">
                        <p className="font-semibold text-[#172033] dark:text-slate-200">{item.actorName}</p>
                        <p className="text-[10px] text-[#64748B] dark:text-slate-400 font-mono">{item.actorRole}</p>
                      </td>
                      <td className="py-3 px-3.5 align-top whitespace-nowrap font-mono text-[11px] text-[#64748B] dark:text-slate-300">
                        {formatWIBDateTime(item.createdAt, true)}
                      </td>
                      <td className="py-3 px-3.5 align-top whitespace-nowrap font-mono font-bold text-[#172033] dark:text-slate-200">
                        {item.retryCount}x
                      </td>
                      <td className="py-3 px-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void retryOfflineItem(item.id)}
                            disabled={!isOnline || item.status === "SYNCING"}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 disabled:opacity-40 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Kirim ulang item ini"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Kirim</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeOfflineItem(item.id)}
                            disabled={item.status === "SYNCING"}
                            className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
                            aria-label={`Hapus ${item.label}`}
                            title="Hapus dari antrean"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1B4D3E] dark:text-emerald-400" />
            <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100 uppercase tracking-wider">
              Modul Didukung Mode Offline & Idempotensi Anti-Duplikat
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {SUPPORTED_OFFLINE_MODULES.map((mod) => (
              <div
                key={mod}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF7EE]/80 dark:bg-slate-800/70 border border-[#C5A059]/25 dark:border-slate-700 text-xs font-semibold text-[#172033] dark:text-slate-200"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-emerald-400 shrink-0" />
                <span>{mod}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {confirmClearAll && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#172033] dark:text-slate-100">
                Kosongkan Semua Antrean?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="p-1 rounded-lg text-[#64748B] hover:text-[#172033] cursor-pointer"
                aria-label="Tutup dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              Seluruh {offlineQueue.length} item yang belum terkirim ke server akan dihapus permanen dari perangkat ini. Pastikan Anda sudah mengekspor Excel jika masih diperlukan.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#EEF2F6] dark:bg-slate-800 text-[#172033] dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllOfflineItems();
                  setConfirmClearAll(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </RoleShell>
  );
}
