"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpen, Save, Loader2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { SantriSelect } from "@/components/ui/SantriSelect";
import { getWIBDate } from "@/lib/date-utils";

function BkTahfidzTambahContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const { accessibleSantriList, tahfidzList, addTahfidz, updateTahfidz, currentUser } = useMizan();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const initializedIdRef = useRef<string | null>(null);

  const editingRecord = editId ? tahfidzList.find((t) => t.id === editId) : undefined;

  const [form, setForm] = useState({
    santriId: "",
    surahName: "An-Naba'",
    ayatStart: 1,
    ayatEnd: 40,
    halaman: 1.5,
    juz: 30,
    predikat: "Sangat Lancar (Mumtaz)",
    targetJuz: 3,
    realisasiJuz: 1.0,
    catatanUstadz: "Tajwid tartil dan makharijul huruf baik"
  });

  useEffect(() => {
    if (editId && editingRecord && initializedIdRef.current !== editId) {
      initializedIdRef.current = editId;
      setForm({
        santriId: editingRecord.santriId,
        surahName: editingRecord.surahName,
        ayatStart: editingRecord.ayatStart,
        ayatEnd: editingRecord.ayatEnd,
        halaman: editingRecord.halaman ?? 1,
        juz: editingRecord.juz,
        predikat: editingRecord.predikat,
        targetJuz: editingRecord.targetJuz ?? 3,
        realisasiJuz: editingRecord.realisasiJuz ?? 1,
        catatanUstadz: editingRecord.catatanUstadz || ""
      });
    }
  }, [editId, editingRecord]);

  const backUrl = currentUser?.role === "SUPER_ADMIN" ? "/admin/tahfidz" : "/bk/tahfidz";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.surahName) return;

    if (editId) {
      setIsSubmitting(true);
      const res = await updateTahfidz(editId, {
        surahName: form.surahName,
        ayatStart: Number(form.ayatStart),
        ayatEnd: Number(form.ayatEnd),
        halaman: Number(form.halaman) || 1,
        juz: Number(form.juz) || 30,
        predikat: form.predikat,
        targetJuz: Number(form.targetJuz) || 3,
        realisasiJuz: Number(form.realisasiJuz) || 1,
        catatanUstadz: form.catatanUstadz,
        ustadzId: currentUser?.id || editingRecord?.ustadzId,
        ustadzName: currentUser?.name || editingRecord?.ustadzName || "Musyrif Tahfidz",
        date: editingRecord?.date || getWIBDate()
      });
      setIsSubmitting(false);
      if (res.success) {
        router.push(backUrl);
      }
      return;
    }

    if (!form.santriId) return;
    const santri = accessibleSantriList.find((s) => s.id === form.santriId);
    if (!santri) return;

    setIsSubmitting(true);
    const today = getWIBDate();
    const res = await addTahfidz({
      santriId: santri.id,
      santriName: santri.name,
      gender: santri.gender,
      surahName: form.surahName,
      ayatStart: Number(form.ayatStart),
      ayatEnd: Number(form.ayatEnd),
      halaman: Number(form.halaman) || 1,
      juz: Number(form.juz) || 30,
      predikat: form.predikat,
      targetJuz: Number(form.targetJuz) || 3,
      realisasiJuz: Number(form.realisasiJuz) || 1,
      catatanUstadz: form.catatanUstadz,
      ustadzId: currentUser?.id,
      ustadzName: currentUser?.name || "Musyrif Tahfidz",
      date: today
    });
    setIsSubmitting(false);
    if (res.success) {
      router.push(backUrl);
    }
  };

  return (
    <RoleShell>
      <div className="max-w-2xl mx-auto space-y-4 pb-28">
        <div>
          <Link
            href={backUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <div className="mizan-card p-5 sm:p-6 bg-white space-y-5">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#172033]">
                {editId ? "Edit Setoran Hafalan" : "Catat Setoran Hafalan Baru"}
              </h1>
              <p className="text-xs text-[#64748B]">
                Pencatatan setoran tahfidz harian dan target juz santri
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <SantriSelect
                label="Pilih Santri"
                required
                disabled={Boolean(editId)}
                santriList={accessibleSantriList}
                value={form.santriId}
                onChange={(id) => setForm({ ...form, santriId: id })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">Nama Surat *</label>
                <input
                  type="text"
                  value={form.surahName}
                  onChange={(e) => setForm({ ...form, surahName: e.target.value })}
                  placeholder="Contoh: Al-Mulk, Yasin, An-Naba'..."
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-semibold text-[#172033]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">Juz</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={form.juz}
                  onChange={(e) => setForm({ ...form, juz: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-bold text-[#172033]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">Ayat Mulai</label>
                <input
                  type="number"
                  min={1}
                  value={form.ayatStart}
                  onChange={(e) => setForm({ ...form, ayatStart: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-medium text-[#172033]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">Ayat Sampai</label>
                <input
                  type="number"
                  min={1}
                  value={form.ayatEnd}
                  onChange={(e) => setForm({ ...form, ayatEnd: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-medium text-[#172033]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">Halaman</label>
                <input
                  type="number"
                  step={0.5}
                  min={0.5}
                  value={form.halaman}
                  onChange={(e) => setForm({ ...form, halaman: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-medium text-[#172033]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">Predikat Kelancaran</label>
              <select
                value={form.predikat}
                onChange={(e) => setForm({ ...form, predikat: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-semibold text-[#172033]"
              >
                <option value="Sangat Lancar (Mumtaz)">Sangat Lancar (Mumtaz)</option>
                <option value="Lancar (Jayyid Jiddan)">Lancar (Jayyid Jiddan)</option>
                <option value="Cukup (Jayyid)">Cukup (Jayyid)</option>
                <option value="Kurang Lancar (Perlu Muroja'ah)">Kurang Lancar (Perlu Muroja&apos;ah)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">Catatan Musyrif / Ustadz</label>
              <textarea
                value={form.catatanUstadz}
                onChange={(e) => setForm({ ...form, catatanUstadz: e.target.value })}
                rows={3}
                placeholder="Ulasan tajwid, mad, waqaf, atau kemajuan santri..."
                className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-medium text-[#172033]"
              />
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex justify-end gap-2">
              <Link
                href={backUrl}
                className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#64748B] font-bold"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-[#1B4D3E] hover:bg-[#1B4D3E]/90 text-white font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{editId ? "Simpan Perubahan" : "Simpan"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </RoleShell>
  );
}

export default function BkTahfidzTambahPage() {
  return (
    <Suspense fallback={null}>
      <BkTahfidzTambahContent />
    </Suspense>
  );
}
