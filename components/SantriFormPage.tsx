"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Upload, User, Loader2, Save, ShieldCheck, HeartPulse, Phone } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { formatScore, getSantriDisciplineStatus, Santri } from "@/lib/mock-data";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

interface SantriFormPageProps {
  mode: "add" | "edit";
  defaultBackHref: string;
}

export function SantriFormPage({ mode, defaultBackHref }: SantriFormPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const targetId = searchParams.get("id") || "";
  const backParam = searchParams.get("back") || "";
  const backHref = backParam || defaultBackHref;

  const { santriList, kelasList, settings, addSantri, updateSantri, refreshData, showToast } = useMizan();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingSantri = mode === "edit" ? santriList.find((s) => s.id === targetId) : undefined;

  const [nis, setNis] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState<"Putra" | "Putri">("Putra");
  const [kelas, setKelas] = useState(kelasList[0] || "1A");
  const [asrama, setAsrama] = useState("");
  const [kamar, setKamar] = useState("");
  const [baseScore, setBaseScore] = useState(String(settings?.defaultBaseScore ?? 70));
  const [waliName, setWaliName] = useState("");
  const [waliPhone, setWaliPhone] = useState("");
  const [musyrifName, setMusyrifName] = useState("");
  const [musyrifPhone, setMusyrifPhone] = useState("");
  const [currentHealthStatus, setCurrentHealthStatus] = useState("Sehat");
  const [riwayatAlergi, setRiwayatAlergi] = useState("");
  const [riwayatPenyakit, setRiwayatPenyakit] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [syncedSantriKey, setSyncedSantriKey] = useState<string>("");

  const existingKey = mode === "edit" && existingSantri ? `${existingSantri.id}:${existingSantri.nis}` : "";
  if (existingKey && existingKey !== syncedSantriKey && existingSantri) {
    setSyncedSantriKey(existingKey);
    setNis(existingSantri.nis || "");
    setName(existingSantri.name || "");
    setGender(existingSantri.gender || "Putra");
    setKelas(existingSantri.class || kelasList[0] || "1A");
    setAsrama(existingSantri.asrama || "");
    setKamar(existingSantri.kamar || "");
    setBaseScore(String(existingSantri.baseScore || settings?.defaultBaseScore || 70.0));
    setWaliName(existingSantri.waliName || "");
    setWaliPhone(existingSantri.waliPhone || "");
    setMusyrifName(existingSantri.musyrifName || "");
    setMusyrifPhone(existingSantri.musyrifPhone || "");
    setCurrentHealthStatus(existingSantri.currentHealthStatus || "Sehat");
    setRiwayatAlergi(existingSantri.riwayatAlergi || "");
    setRiwayatPenyakit(existingSantri.riwayatPenyakit || "");
    setAvatarUrl(existingSantri.avatarUrl || "");
  }

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Pilih berkas gambar (JPG/PNG/WebP)", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran foto maksimal 5 MB", "error");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const uploadSantriPhoto = async (santriId: string, file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("santriId", santriId);
    const token = typeof window !== "undefined" ? localStorage.getItem("mizan_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch("/api/upload-avatar", {
      method: "POST",
      headers,
      credentials: "include",
      body: formData
    });
    const json = await res.json();
    if (res.ok && json.success) {
      return json.data?.avatarUrl || json.avatarUrl || null;
    }
    throw new Error(json.message || "Gagal mengunggah foto santri");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nis.trim() || !name.trim()) {
      showToast("NIS dan nama santri wajib diisi", "error");
      return;
    }

    setIsSaving(true);
    try {
      let finalAvatarUrl = avatarUrl;
      const resolvedId = mode === "edit" && existingSantri ? existingSantri.id : `santri-${nis.trim()}`;

      if (selectedFile) {
        const uploaded = await uploadSantriPhoto(resolvedId, selectedFile);
        if (uploaded) {
          finalAvatarUrl = uploaded;
        }
      }

      const parsedBaseScore = parseFloat(baseScore) || settings?.defaultBaseScore || 70.0;

      if (mode === "add") {
        const autoStatus = getSantriDisciplineStatus(parsedBaseScore, settings).status;
        const res = await addSantri({
          id: resolvedId,
          nis: nis.trim(),
          name: name.trim(),
          gender,
          class: kelas,
          asrama: asrama.trim(),
          kamar: kamar.trim(),
          baseScore: parsedBaseScore,
          currentScore: parsedBaseScore,
          status: autoStatus,
          waliName: waliName.trim(),
          waliPhone: waliPhone.trim(),
          musyrifName: musyrifName.trim(),
          musyrifPhone: musyrifPhone.trim(),
          currentHealthStatus,
          riwayatAlergi: riwayatAlergi.trim(),
          riwayatPenyakit: riwayatPenyakit.trim(),
          avatarUrl: finalAvatarUrl
        });
        if (res.success) {
          await refreshData();
          router.push(backHref);
        }
      } else if (existingSantri) {
        const autoStatus = getSantriDisciplineStatus(existingSantri.currentScore ?? parsedBaseScore, settings).status;
        const res = await updateSantri(existingSantri.id, {
          nis: nis.trim(),
          name: name.trim(),
          gender,
          class: kelas,
          asrama: asrama.trim(),
          kamar: kamar.trim(),
          baseScore: parsedBaseScore,
          status: autoStatus,
          waliName: waliName.trim(),
          waliPhone: waliPhone.trim(),
          musyrifName: musyrifName.trim(),
          musyrifPhone: musyrifPhone.trim(),
          currentHealthStatus,
          riwayatAlergi: riwayatAlergi.trim(),
          riwayatPenyakit: riwayatPenyakit.trim(),
          avatarUrl: finalAvatarUrl
        });
        if (res.success) {
          await refreshData();
          router.push(backHref);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan data santri";
      showToast(msg, "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (mode === "edit" && santriList.length > 0 && !existingSantri) {
    return (
      <RoleShell>
        <div className="max-w-xl mx-auto py-12 text-center space-y-3">
          <p className="text-sm font-bold text-[#64748B]">Data santri tidak ditemukan.</p>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>
      </RoleShell>
    );
  }

  const defaultAvatar =
    gender === "Putri" ? "/default-avatar-ustadzah.jpg" : "/default-avatar-ustadz.jpg";
  const displayedPhoto = previewUrl || avatarUrl || defaultAvatar;
  const effectiveScore =
    mode === "edit" && existingSantri
      ? existingSantri.currentScore
      : parseFloat(baseScore) || settings?.defaultBaseScore || 70.0;
  const autoDiscipline = getSantriDisciplineStatus(effectiveScore, settings);

  return (
    <RoleShell>
      <div className="w-full space-y-4 pb-28">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <Card className="p-5 sm:p-6 bg-white space-y-5">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="w-10 h-10 rounded-2xl bg-[#ECFDF5] text-[#1B4D3E] flex items-center justify-center border border-[#A7F3D0]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-serif font-black text-[#172033]">
                {mode === "add" ? "Tambah Santri Baru" : "Ubah Data & Foto Profil Santri"}
              </h1>
              <p className="text-xs text-[#64748B]">
                {mode === "add"
                  ? "Lengkapi biodata dan foto profil santri baru"
                  : `Perbarui biodata dan foto profil ${existingSantri?.name || "santri"}`}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-[#FAF7EE] border border-[#E2E8F0]">
              <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-[#1B4D3E]/30 bg-white shrink-0">
                <img
                  src={displayedPhoto}
                  alt={name || "Foto Santri"}
                  onError={(e) => {
                    e.currentTarget.src = defaultAvatar;
                  }}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="flex-1 text-center sm:text-left space-y-2">
                <p className="text-xs font-bold text-[#172033]">Foto Profil Santri</p>
                <p className="text-[11px] text-[#64748B]">
                  Format JPG/PNG/WebP maksimal 5 MB. Foto akan tampil di profil, daftar santri, dan rapor PDF.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer hover:bg-[#153e32]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{selectedFile ? "Ganti" : "Unggah"}</span>
                </button>
                {selectedFile && (
                  <p className="text-[10px] font-bold text-[#065F46]">
                    Berkas dipilih: {selectedFile.name}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#E2E8F0]">
                <User className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
                  Identitas, Akademik &amp; Asrama
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    No. Stambuk / NIS *
                  </label>
                  <input
                    type="text"
                    required
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    placeholder="221488"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] font-mono focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap santri..."
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as "Putra" | "Putri")}
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  >
                    <option value="Putra">Santri Putra</option>
                    <option value="Putri">Santriwati Putri</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Kelas
                  </label>
                  <select
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  >
                    {kelasList.map((cls) => (
                      <option key={cls} value={cls}>{cls}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Skor Awal Baku
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    value={baseScore}
                    onChange={(e) => setBaseScore(e.target.value)}
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] font-mono focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Asrama
                  </label>
                  <input
                    type="text"
                    value={asrama}
                    onChange={(e) => setAsrama(e.target.value)}
                    placeholder="Asrama Putra Kampus Mahato"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Kamar
                  </label>
                  <input
                    type="text"
                    value={kamar}
                    onChange={(e) => setKamar(e.target.value)}
                    placeholder="Kamar Ali Bin Abi Thalib"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Status Pembinaan (Otomatis dari Nilai)
                  </label>
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[#1B4D3E] shrink-0" />
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold truncate ${autoDiscipline.bg}`} style={{ color: autoDiscipline.color }}>
                        {autoDiscipline.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-[#172033] shrink-0">
                      {formatScore(effectiveScore)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#E2E8F0]">
                <Phone className="w-4 h-4 text-[#A8833E]" />
                <h2 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
                  Data Orang Tua / Wali &amp; Musyrif Kamar
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    type="text"
                    value={waliName}
                    onChange={(e) => setWaliName(e.target.value)}
                    placeholder="Bapak / Ibu..."
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Kontak Telepon / WA Wali
                  </label>
                  <input
                    type="text"
                    value={waliPhone}
                    onChange={(e) => setWaliPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Nama Musyrif / Pembina Kamar
                  </label>
                  <input
                    type="text"
                    value={musyrifName}
                    onChange={(e) => setMusyrifName(e.target.value)}
                    placeholder="Ust. / Ustdz..."
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    No. HP / WA Musyrif
                  </label>
                  <input
                    type="text"
                    value={musyrifPhone}
                    onChange={(e) => setMusyrifPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#E2E8F0]">
                <HeartPulse className="w-4 h-4 text-rose-600" />
                <h2 className="text-xs font-bold text-[#172033] uppercase tracking-wider">
                  Kesehatan &amp; Catatan Medis Poskestren
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Status Kesehatan Saat Ini
                  </label>
                  <select
                    value={currentHealthStatus}
                    onChange={(e) => setCurrentHealthStatus(e.target.value)}
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  >
                    <option value="Sehat">Sehat</option>
                    <option value="Rawat Jalan">Rawat Jalan</option>
                    <option value="Istirahat di Kamar">Istirahat di Kamar</option>
                    <option value="Rawat Inap Klinik">Rawat Inap Klinik</option>
                    <option value="Rujuk RS">Rujuk RS</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Riwayat Alergi
                  </label>
                  <input
                    type="text"
                    value={riwayatAlergi}
                    onChange={(e) => setRiwayatAlergi(e.target.value)}
                    placeholder="Contoh: Alergi debu, udang, atau Tidak ada"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] uppercase mb-1">
                    Riwayat Penyakit
                  </label>
                  <input
                    type="text"
                    value={riwayatPenyakit}
                    onChange={(e) => setRiwayatPenyakit(e.target.value)}
                    placeholder="Contoh: Asma, maag, atau Tidak ada"
                    className="w-full p-2.5 text-xs bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
              <Link
                href={backHref}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-[#64748B] bg-[#EEF2F6] hover:bg-[#E2E8F0]"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1B4D3E] hover:bg-[#153e32] disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Simpan</span>
              </button>
            </div>
          </form>
        </Card>
      </div>
    </RoleShell>
  );
}
