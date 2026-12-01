"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ClipboardList, Save, Loader2, AlertCircle } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { SantriSelect } from "@/components/ui/SantriSelect";
import { getWIBDate } from "@/lib/date-utils";
import { CatatanMusyrif } from "@/lib/mock-data";

type SkorLevel = CatatanMusyrif["adabSosialSkor"];
const SKOR_OPTIONS: SkorLevel[] = ["Sangat Baik", "Baik", "Cukup", "Butuh Perhatian"];

function BkCatatanMusyrifCatatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const preselectedSantriId = searchParams.get("santriId");

  const {
    accessibleSantriList,
    catatanMusyrifList,
    addCatatanMusyrif,
    updateCatatanMusyrif,
    currentUser
  } = useMizan();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const initializedRef = useRef<string | null>(null);

  const editingRecord = editId ? catatanMusyrifList.find((c) => c.id === editId) : undefined;

  const [form, setForm] = useState({
    santriId: preselectedSantriId || "",
    periode: getWIBDate(),
    adabSosialSkor: "Baik" as SkorLevel,
    kemandirianSkor: "Baik" as SkorLevel,
    kebersihanKamarSkor: "Baik" as SkorLevel,
    catatanPerkembangan: "",
    rekomendasiUntukWali: ""
  });

  useEffect(() => {
    if (editId && editingRecord && initializedRef.current !== `edit:${editId}`) {
      initializedRef.current = `edit:${editId}`;
      setForm({
        santriId: editingRecord.santriId,
        periode: editingRecord.periode || getWIBDate(),
        adabSosialSkor: editingRecord.adabSosialSkor || "Baik",
        kemandirianSkor: editingRecord.kemandirianSkor || "Baik",
        kebersihanKamarSkor: editingRecord.kebersihanKamarSkor || "Baik",
        catatanPerkembangan: editingRecord.catatanPerkembangan || "",
        rekomendasiUntukWali: editingRecord.rekomendasiUntukWali || ""
      });
    } else if (!editId && preselectedSantriId && initializedRef.current !== `santri:${preselectedSantriId}`) {
      initializedRef.current = `santri:${preselectedSantriId}`;
      setForm((prev) => ({ ...prev, santriId: preselectedSantriId }));
    }
  }, [editId, editingRecord, preselectedSantriId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!form.catatanPerkembangan.trim()) {
      setErrorMsg("Catatan perkembangan santri wajib diisi.");
      return;
    }

    if (editId) {
      setIsSubmitting(true);
      const res = await updateCatatanMusyrif(editId, {
        periode: form.periode.trim() || getWIBDate(),
        adabSosialSkor: form.adabSosialSkor,
        kemandirianSkor: form.kemandirianSkor,
        kebersihanKamarSkor: form.kebersihanKamarSkor,
        catatanPerkembangan: form.catatanPerkembangan.trim(),
        rekomendasiUntukWali: form.rekomendasiUntukWali.trim()
      });
      setIsSubmitting(false);
      if (res.success) {
        router.push("/bk/catatan-musyrif");
      } else {
        setErrorMsg(res.message || "Gagal memperbarui catatan musyrif.");
      }
      return;
    }

    if (!form.santriId) {
      setErrorMsg("Silakan pilih santri terlebih dahulu.");
      return;
    }

    const santri = accessibleSantriList.find((s) => s.id === form.santriId);
    if (!santri) {
      setErrorMsg("Data santri tidak ditemukan.");
      return;
    }

    setIsSubmitting(true);
    const res = await addCatatanMusyrif({
      santriId: santri.id,
      santriName: santri.name,
      gender: santri.gender,
      musyrifId: currentUser?.id || "",
      musyrifName: currentUser?.name || "Musyrif",
      periode: form.periode.trim() || getWIBDate(),
      adabSosialSkor: form.adabSosialSkor,
      kemandirianSkor: form.kemandirianSkor,
      kebersihanKamarSkor: form.kebersihanKamarSkor,
      catatanPerkembangan: form.catatanPerkembangan.trim(),
      rekomendasiUntukWali: form.rekomendasiUntukWali.trim()
    });
    setIsSubmitting(false);
    if (res.success) {
      router.push("/bk/catatan-musyrif");
    } else {
      setErrorMsg(res.message || "Gagal menyimpan catatan musyrif.");
    }
  };

  return (
    <RoleShell>
      <div className="max-w-2xl mx-auto space-y-4 pb-28">
        <div>
          <Link
            href="/bk/catatan-musyrif"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <div className="mizan-card p-5 sm:p-6 bg-white space-y-5">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7EE] text-[#A8833E] flex items-center justify-center border border-[#C5A059]/40">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#172033]">
                {editId ? "Edit Catatan Musyrif" : "Catat Ulasan Musyrif Kamar"}
              </h1>
              <p className="text-xs text-[#64748B]">
                Evaluasi adab sosial, kemandirian, kebersihan kamar, dan rekomendasi wali santri
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <SantriSelect
                label="Pilih Santri"
                required
                disabled={Boolean(editId)}
                santriList={accessibleSantriList}
                value={form.santriId}
                onChange={(id) => {
                  setForm((prev) => ({ ...prev, santriId: id }));
                  setErrorMsg("");
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">
                Periode / Tanggal *
              </label>
              <input
                type="text"
                maxLength={32}
                value={form.periode}
                onChange={(e) => setForm({ ...form, periode: e.target.value })}
                placeholder="Contoh: 2026-12-01 atau Pekan 1 Desember"
                className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-semibold text-[#172033]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Adab & Sosial
                </label>
                <select
                  value={form.adabSosialSkor}
                  onChange={(e) => setForm({ ...form, adabSosialSkor: e.target.value as SkorLevel })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-semibold text-[#172033]"
                >
                  {SKOR_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Kemandirian
                </label>
                <select
                  value={form.kemandirianSkor}
                  onChange={(e) => setForm({ ...form, kemandirianSkor: e.target.value as SkorLevel })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-semibold text-[#172033]"
                >
                  {SKOR_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#172033] mb-1">
                  Kebersihan Kamar
                </label>
                <select
                  value={form.kebersihanKamarSkor}
                  onChange={(e) => setForm({ ...form, kebersihanKamarSkor: e.target.value as SkorLevel })}
                  className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-semibold text-[#172033]"
                >
                  {SKOR_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">
                Catatan Perkembangan *
              </label>
              <textarea
                value={form.catatanPerkembangan}
                onChange={(e) => setForm({ ...form, catatanPerkembangan: e.target.value })}
                rows={4}
                required
                placeholder="Tulis perkembangan adab, kebiasaan kamar, dan pembinaan santri..."
                className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-medium text-[#172033]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#172033] mb-1">
                Rekomendasi / Tindak Lanjut untuk Wali
              </label>
              <textarea
                value={form.rekomendasiUntukWali}
                onChange={(e) => setForm({ ...form, rekomendasiUntukWali: e.target.value })}
                rows={3}
                placeholder="Saran pendampingan atau komunikasi untuk orang tua / wali santri..."
                className="w-full p-2.5 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] font-medium text-[#172033]"
              />
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex justify-end gap-2">
              <Link
                href="/bk/catatan-musyrif"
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
                <span>{editId ? "Simpan Perubahan" : "Simpan Catatan"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </RoleShell>
  );
}

export default function BkCatatanMusyrifCatatPage() {
  return (
    <Suspense fallback={null}>
      <BkCatatanMusyrifCatatContent />
    </Suspense>
  );
}
