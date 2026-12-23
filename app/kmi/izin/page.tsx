"use client";

import React, { useMemo, useState } from "react";
import { Check, Info, Search, Ticket, Trash2, X } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import type { KmiApprovalStatus } from "@/lib/kmi-types";
import { getKmiDayLabel, getWibTodayDate } from "@/lib/kmi-utils";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

const PAGE_SIZE = 20;

export default function KmiIzinPage() {
  const {
    activeRole,
    currentUser,
    santriList,
    kmiIzinList,
    kmiHolidays,
    kmiJadwalList,
    perizinanList,
    kesehatanList,
    addKmiIzin,
    approveKmiIzinItem,
    deleteKmiIzinItem,
  } = useMizan();

  const effectiveUnit = "ALL";

  const scopedSantri = useMemo(
    () => (effectiveUnit === "ALL" ? santriList : santriList.filter((s) => s.gender === effectiveUnit)),
    [santriList, effectiveUnit]
  );

  const [santriId, setSantriId] = useState("");
  const [date, setDate] = useState(getWibTodayDate);
  const [mode, setMode] = useState<"harian" | "jp">("harian");
  const [jpStart, setJpStart] = useState(1);
  const [jpEnd, setJpEnd] = useState(0);
  const [status, setStatus] = useState<"Izin" | "Sakit">("Izin");
  const [approvalStatus, setApprovalStatus] = useState<KmiApprovalStatus>("DISETUJUI");
  const [alasan, setAlasan] = useState("");
  const [refPengasuhan, setRefPengasuhan] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | KmiApprovalStatus>("ALL");
  const [page, setPage] = useState(1);

  const handleApproveIzin = async (id: string, nextStatus: "DISETUJUI" | "DITOLAK") => {
    if (busyId) return;
    setBusyId(id);
    try {
      await approveKmiIzinItem(id, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteIzin = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await deleteKmiIzinItem(id);
    } finally {
      setBusyId(null);
    }
  };

  const selectedSantri = useMemo(
    () => scopedSantri.find((s) => s.id === santriId) || scopedSantri[0],
    [scopedSantri, santriId]
  );

  const dayMeta = useMemo(
    () =>
      getKmiDayLabel(
        date,
        selectedSantri?.gender || "Putra",
        kmiHolidays,
        kmiJadwalList,
        selectedSantri?.class || ""
      ),
    [date, selectedSantri, kmiHolidays, kmiJadwalList]
  );

  const externalInfos = useMemo(() => {
    const items: Array<{
      santriId: string;
      santriName: string;
      santriClass: string;
      label: string;
      detail: string;
      suggestedStatus: "Izin" | "Sakit";
    }> = [];
    const scopedIds = new Set(scopedSantri.map((s) => s.id));

    for (const p of perizinanList) {
      if (!scopedIds.has(p.santriId)) continue;
      if (p.status === "DITOLAK" || p.status === "SELESAI") continue;
      const start = (p.tglKeluar || "").slice(0, 10);
      const end = (p.tglKembali || p.tglKeluar || "").slice(0, 10);
      if (start && date >= start && date <= (end || start)) {
        items.push({
          santriId: p.santriId,
          santriName: p.santriName,
          santriClass: p.santriClass,
          label: "Info: Izin Pengasuhan",
          detail: `${p.jenisIzin} (${p.alasan})`,
          suggestedStatus: "Izin",
        });
      }
    }

    for (const k of kesehatanList) {
      if (!scopedIds.has(k.santriId) || k.statusRawat === "Sembuh") continue;
      items.push({
        santriId: k.santriId,
        santriName: k.santriName,
        santriClass: "-",
        label: "Info: Rawat Poskestren",
        detail: `${k.statusRawat} - ${k.keluhan}`,
        suggestedStatus: "Sakit",
      });
    }

    return items;
  }, [scopedSantri, perizinanList, kesehatanList, date]);

  const filteredIzin = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kmiIzinList.filter((iz) => {
      if (effectiveUnit !== "ALL" && iz.gender !== effectiveUnit) return false;
      if (statusFilter !== "ALL" && iz.approvalStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        iz.santriName.toLowerCase().includes(q) ||
        iz.santriClass.toLowerCase().includes(q) ||
        iz.alasan.toLowerCase().includes(q)
      );
    });
  }, [kmiIzinList, effectiveUnit, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredIzin.length / PAGE_SIZE));
  const pagedIzin = useMemo(
    () => filteredIzin.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredIzin, page]
  );

  const maxJp = Math.max(1, dayMeta.expectedJp);
  const effectiveJpStart = Math.max(1, Math.min(jpStart, maxJp));
  const effectiveJpEnd = jpEnd > 0 ? Math.max(effectiveJpStart, Math.min(jpEnd, maxJp)) : maxJp;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSantri || dayMeta.expectedJp === 0) return;
    setIsSaving(true);
    try {
      const clampedStart = mode === "harian" ? 1 : effectiveJpStart;
      const clampedEnd = mode === "harian" ? dayMeta.expectedJp : effectiveJpEnd;
      const res = await addKmiIzin({
        santriId: selectedSantri.id,
        date,
        mode,
        jpStart: clampedStart,
        jpEnd: clampedEnd,
        status,
        approvalStatus,
        alasan: alasan.trim(),
        refPengasuhan: refPengasuhan.trim(),
        petugasId: currentUser?.id || "",
        petugasName: currentUser?.name || "KMI",
      });
      if (res.success) {
        setAlasan("");
        setRefPengasuhan("");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <RoleShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] dark:text-slate-100">
            Persetujuan Izin Sekolah KMI Mandiri
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Izin Pengasuhan & Poskestren hanya tampil sebagai informasi. Absen KMI hanya terisi setelah persetujuan KMI.
          </p>
        </div>

        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1B4D3E]">
            <Ticket className="w-4 h-4" />
            <span>Buat / Setujui Izin Sekolah KMI</span>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Santri</label>
              <select
                value={selectedSantri?.id || ""}
                onChange={(e) => setSantriId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              >
                {scopedSantri.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.class})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">
                Tanggal ({dayMeta.dayName}, {dayMeta.expectedJp} JP)
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Jenis & Status</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "Izin" | "Sakit")}
                  className="px-2.5 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="Izin">Izin</option>
                  <option value="Sakit">Sakit</option>
                </select>
                <select
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value as KmiApprovalStatus)}
                  className="px-2.5 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="DISETUJUI">Langsung Setujui</option>
                  <option value="MENUNGGU">Menunggu Review</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Cakupan JP</label>
              <div className="flex items-center gap-1.5">
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as "harian" | "jp")}
                  className="flex-1 px-2.5 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
                >
                  <option value="harian">1 Hari ({dayMeta.expectedJp} JP)</option>
                  <option value="jp">Rentang JP</option>
                </select>
                {mode === "jp" && (
                  <>
                    <input
                      type="number"
                      min={1}
                      max={maxJp}
                      value={effectiveJpStart}
                      onChange={(e) => setJpStart(Number(e.target.value) || 1)}
                      className="w-12 px-2 py-2 rounded-xl text-xs text-center bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={maxJp}
                      value={effectiveJpEnd}
                      onChange={(e) => setJpEnd(Number(e.target.value) || 1)}
                      className="w-12 px-2 py-2 rounded-xl text-xs text-center bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4]"
                    />
                  </>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Alasan Izin KMI</label>
              <input
                type="text"
                required
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="Alasan tidak mengikuti pelajaran..."
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#64748B] block mb-1">Referensi (Opsional)</label>
              <input
                type="text"
                value={refPengasuhan}
                onChange={(e) => setRefPengasuhan(e.target.value)}
                placeholder="Surat izin / keterangan dokter"
                className="w-full px-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700"
              />
            </div>

            <div className="flex items-end justify-end">
              <button
                type="submit"
                disabled={isSaving || dayMeta.expectedJp === 0 || !selectedSantri}
                className="w-full sm:w-auto px-5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Simpan
              </button>
            </div>
          </form>
        </Card>

        {externalInfos.length > 0 && (
          <Card className="p-4 space-y-2.5 bg-amber-50/50 border-amber-200">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
              <Info className="w-4 h-4" />
              <span>Informasi Pengasuhan & Poskestren ({externalInfos.length}) - Hanya Referensi</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
              {externalInfos.slice(0, 8).map((info, idx) => (
                <div key={`${info.santriId}-${idx}`} className="p-2.5 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172033] truncate">{info.santriName}</p>
                    <p className="text-[10px] font-bold text-amber-800">{info.label}</p>
                    <p className="text-[10px] text-[#64748B] truncate">{info.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSantriId(info.santriId);
                      setStatus(info.suggestedStatus);
                      setRefPengasuhan(`${info.label}: ${info.detail}`);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF7EE] border border-[#C5A059]/30 text-[11px] font-bold text-[#A8833E] cursor-pointer shrink-0"
                  >
                    Pilih
                  </button>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari santri atau alasan..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(["ALL", "MENUNGGU", "DISETUJUI", "DITOLAK"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  statusFilter === st
                    ? "bg-[#1B4D3E] text-white"
                    : "bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
                }`}
              >
                {st === "ALL" ? "Semua" : st === "MENUNGGU" ? "Menunggu" : st === "DISETUJUI" ? "Disetujui" : "Ditolak"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          {pagedIzin.map((iz) => (
            <Card key={iz.id} className="p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-[#1B4D3E]">
                    {iz.status} | JP {iz.jpStart}-{iz.jpEnd}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      iz.approvalStatus === "DISETUJUI"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : iz.approvalStatus === "DITOLAK"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {iz.approvalStatus}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">
                  {iz.santriName} ({iz.santriClass})
                </p>
                <p className="text-[11px] text-[#64748B]">{iz.date}</p>
                <p className="text-xs text-[#475569] dark:text-slate-300 line-clamp-2">{iz.alasan}</p>
                {iz.refPengasuhan && (
                  <p className="text-[10px] font-semibold text-[#A8833E] truncate">Ref: {iz.refPengasuhan}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
                {iz.approvalStatus === "MENUNGGU" && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === iz.id}
                      onClick={() => handleApproveIzin(iz.id, "DISETUJUI")}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3 h-3" />
                      <span>Setujui</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === iz.id}
                      onClick={() => handleApproveIzin(iz.id, "DITOLAK")}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3 h-3" />
                      <span>Tolak</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={busyId === iz.id}
                  onClick={() => handleDeleteIzin(iz.id)}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{busyId === iz.id ? "..." : "Hapus"}</span>
                </button>
              </div>
            </Card>
          ))}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-[#E2EBF4] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <span className="text-xs font-bold text-[#64748B]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl border border-[#E2EBF4] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>
    </RoleShell>
  );
}
