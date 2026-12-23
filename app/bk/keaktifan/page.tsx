"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Sparkles,
  Plus,
  Search,
  Award,
  Calendar,
  Trash2,
  Edit2
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Avatar } from "@/components/ui/Avatar";
import { DeleteModal } from "@/components/ui/DeleteModal";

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

export default function PengasuhanKeaktifanPage() {
  const { keaktifanList, deleteKeaktifan, currentUser, activeRole } = useMizan();
  const [searchQuery, setSearchQuery] = useState("");
  const [kategoriFilter, setKategoriFilter] = useState("ALL");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const userGender = currentUser?.gender;

  const filteredList = useMemo(() => {
    let list = keaktifanList || [];
    if (activeRole !== "SUPER_ADMIN" && (userGender === "Putra" || userGender === "Putri")) {
      list = list.filter((k) => k.gender === userGender);
    }
    if (kategoriFilter !== "ALL") {
      list = list.filter((k) => k.kategori === kategoriFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (k) =>
          k.santriName.toLowerCase().includes(q) ||
          k.namaKegiatan.toLowerCase().includes(q) ||
          (k.peran || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [keaktifanList, activeRole, userGender, kategoriFilter, searchQuery]);

  return (
    <RoleShell>
      <div className="space-y-4 pb-20">
        <div className="mizan-card p-4 sm:p-6 bg-white space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-xl font-bold text-[#172033] tracking-tight">
                  Keaktifan & Kegiatan Santri
                </h1>
                <p className="text-xs text-[#64748B]">
                  Partisipasi ekstrakurikuler, organisasi, dan prestasi untuk Rapor Mental & Orang Tua
                </p>
              </div>
            </div>

            <Link
              href="/bk/keaktifan/tambah"
              className="mizan-btn-primary text-xs px-4 py-2.5 flex items-center gap-1.5 rounded-xl font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama santri, kegiatan, atau peran..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none"
              />
            </div>
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white focus:border-[#1B4D3E] outline-none"
            >
              <option value="ALL">Semua Kategori</option>
              {KATEGORI_LIST.map((kat) => (
                <option key={kat} value={kat}>{kat}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="mizan-card p-4 sm:p-5 bg-white">
          {filteredList.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              Belum ada catatan keaktifan santri. Klik &quot;Tambah&quot; untuk menambahkan.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredList.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAF7F2]/60 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Avatar
                      initials={(item.santriName || "SN").slice(0, 2).toUpperCase()}
                      name={item.santriName}
                      gender={item.gender}
                      size="sm"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-bold text-[#172033] truncate">{item.santriName}</p>
                        {item.santriClass && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#64748B]">
                            {item.santriClass}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#1B4D3E]">{item.namaKegiatan}</p>
                      <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                          {item.kategori}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                          {item.peran} • {item.tingkat}
                        </span>
                        {item.poinApresiasi > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200">
                            <Award className="w-3 h-3" /> +{item.poinApresiasi} Poin
                          </span>
                        )}
                      </div>
                      {item.catatan && (
                        <p className="text-[11px] text-[#475569] leading-relaxed">{item.catatan}</p>
                      )}
                      <div className="flex items-center gap-2 text-[10px] text-[#94A3B8]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {item.tanggal || item.createdAt}
                        </span>
                        {item.pembinaName && <span>• {item.pembinaName}</span>}
                      </div>
                    </div>
                  </div>

                  {(activeRole === "SUPER_ADMIN" || activeRole === "PENGASUHAN") && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Link
                        href={`/bk/keaktifan/tambah?id=${encodeURIComponent(item.id)}`}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#FAF7EE] transition-colors"
                        title="Edit catatan"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: item.id, name: `${item.santriName} (${item.namaKegiatan})` })}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Hapus catatan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <DeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setIsDeleting(true);
          await deleteKeaktifan(deleteTarget.id);
          setIsDeleting(false);
          setDeleteTarget(null);
        }}
        title="Hapus Catatan Keaktifan"
        message={deleteTarget ? `Yakin ingin menghapus catatan keaktifan ${deleteTarget.name}?` : undefined}
        isLoading={isDeleting}
      />
    </RoleShell>
  );
}
