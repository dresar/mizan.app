"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Sparkles, Save, Loader2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { SantriSelect } from "@/components/ui/SantriSelect";
import { getWIBDate } from "@/lib/date-utils";

const KATEGORI_LIST = [
  "Ekstrakurikuler",
  "Organisasi (OPPM)",
  "Keagamaan & Dakwah",
  "Bahasa & Muhadhoroh",
  "Olahraga & Kesehatan",
  "Kesenian & Keterampilan",
  "Lomba / Prestasi",
  "Sosial & Pengabdian"
];

const PERAN_LIST = [
  "Peserta Aktif",
  "Ketua / Koordinator",
  "Pengurus Inti",
  "Juara 1",
  "Juara 2",
  "Juara 3",
  "Harapan / Finalis",
  "Delegasi Pondok"
];

const TINGKAT_LIST = [
  "Kamar / Asrama",
  "Kelas",
  "Pesantren",
  "Kecamatan / Rayon",
  "Kabupaten / Kota",
  "Provinsi",
  "Nasional"
];

function BkKeaktifanTambahContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const { accessibleSantriList, keaktifanList, addKeaktifan, updateKeaktifan, currentUser } = useMizan();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const initializedIdRef = useRef<string | null>(null);

  const editingRecord = editId ? keaktifanList.find((k) => k.id === editId) : undefined;

  const [form, setForm] = useState({
    santriId: "",
    namaKegiatan: "",
    kategori: "Ekstrakurikuler",
    peran: "Peserta Aktif",
    tingkat: "Pesantren",
    tanggal: getWIBDate(),
    poinApresiasi: 5,
    catatan: ""
  });

  useEffect(() => {
    if (editId && editingRecord && initializedIdRef.current !== editId) {
      initializedIdRef.current = editId;
      setForm({
        santriId: editingRecord.santriId,
        namaKegiatan: editingRecord.namaKegiatan,
        kategori: editingRecord.kategori || "Ekstrakurikuler",
        peran: editingRecord.peran || "Peserta Aktif",
        tingkat: editingRecord.tingkat || "Pesantren",
        tanggal: editingRecord.tanggal || getWIBDate(),
        poinApresiasi: editingRecord.poinApresiasi ?? 0,
        catatan: editingRecord.catatan || ""
      });
    }
  }, [editId, editingRecord]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.namaKegiatan.trim()) return;

    if (editId) {
      setIsSubmitting(true);
      const res = await updateKeaktifan(editId, {
        namaKegiatan: form.namaKegiatan.trim(),
        kategori: form.kategori,
        peran: form.peran,
        tingkat: form.tingkat,
        tanggal: form.tanggal,
        poinApresiasi: Number(form.poinApresiasi) || 0,
        catatan: form.catatan.trim()
      });
      setIsSubmitting(false);
      if (res.success) {
        router.push("/bk/keaktifan");
      }
      return;
    }

    if (!form.santriId) return;
    const santri = accessibleSantriList.find((s) => s.id === form.santriId);
    if (!santri) return;

    setIsSubmitting(true);
    const res = await addKeaktifan({
      santriId: santri.id,
      santriName: santri.name,
      santriClass: santri.class,
      gender: santri.gender,
      namaKegiatan: form.namaKegiatan.trim(),
      kategori: form.kategori,
      peran: form.peran,
      tingkat: form.tingkat,
      tanggal: form.tanggal,
      poinApresiasi: Number(form.poinApresiasi) || 0,
      catatan: form.catatan.trim(),
      pembinaId: currentUser?.id,
      pembinaName: currentUser?.name || "Guru BK"
    });
    setIsSubmitting(false);
    if (res.success) {
      router.push("/bk/keaktifan");
    }
  };

  return (
    <RoleShell>
      <div className="max-w-2xl mx-auto space-y-4 pb-28">
        <div>
          <Link
            href="/bk/keaktifan"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <div className="mizan-card p-5 sm:p-6 bg-white space-y-5">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#172033]">
                {editId ? "Edit Keaktifan & Kegiatan Santri" : "Input Keaktifan & Kegiatan Santri"}
              </h1>
              <p className="text-xs text-[#64748B]">
                Rekam partisipasi kegiatan santri untuk Rapor Mental dan Orang Tua
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">Santri *</label>
              <SantriSelect
                disabled={Boolean(editId)}
                santriList={accessibleSantriList}
                value={form.santriId}
                onChange={(val) => setForm((p) => ({ ...p, santriId: val }))}
                placeholder="Pilih Santri..."
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Nama Kegiatan / Lomba *
              </label>
              <input
                type="text"
                required
                value={form.namaKegiatan}
                onChange={(e) => setForm((p) => ({ ...p, namaKegiatan: e.target.value }))}
                placeholder="Misal: Pramuka Gudep, Pidato Bahasa Arab, Lomba MTQ..."
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Kategori</label>
                <select
                  value={form.kategori}
                  onChange={(e) => setForm((p) => ({ ...p, kategori: e.target.value }))}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#E2E8F0] bg-white focus:border-[#1B4D3E] outline-none"
                >
                  {KATEGORI_LIST.map((kat) => (
                    <option key={kat} value={kat}>{kat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Peran / Capaian</label>
                <select
                  value={form.peran}
                  onChange={(e) => setForm((p) => ({ ...p, peran: e.target.value }))}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#E2E8F0] bg-white focus:border-[#1B4D3E] outline-none"
                >
                  {PERAN_LIST.map((per) => (
                    <option key={per} value={per}>{per}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Tingkat</label>
                <select
                  value={form.tingkat}
                  onChange={(e) => setForm((p) => ({ ...p, tingkat: e.target.value }))}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#E2E8F0] bg-white focus:border-[#1B4D3E] outline-none"
                >
                  {TINGKAT_LIST.map((tk) => (
                    <option key={tk} value={tk}>{tk}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#475569] mb-1">Tanggal</label>
                <input
                  type="date"
                  value={form.tanggal}
                  onChange={(e) => setForm((p) => ({ ...p, tanggal: e.target.value }))}
                  className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Poin Apresiasi (Opsional)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.poinApresiasi}
                onChange={(e) => setForm((p) => ({ ...p, poinApresiasi: Number(e.target.value) }))}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Catatan Pembina / Detail
              </label>
              <textarea
                rows={3}
                value={form.catatan}
                onChange={(e) => setForm((p) => ({ ...p, catatan: e.target.value }))}
                placeholder="Keterangan keaktifan atau kontribusi santri..."
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
              <Link
                href="/bk/keaktifan"
                className="px-4 py-2.5 text-xs font-semibold rounded-xl border border-[#E2E8F0] text-[#64748B]"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || (!editId && !form.santriId) || !form.namaKegiatan.trim()}
                className="mizan-btn-primary px-6 py-2.5 text-xs font-bold rounded-xl disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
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

export default function BkKeaktifanTambahPage() {
  return (
    <Suspense fallback={null}>
      <BkKeaktifanTambahContent />
    </Suspense>
  );
}
