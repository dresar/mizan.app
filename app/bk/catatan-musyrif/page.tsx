"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Plus,
  Search,
  Calendar,
  Trash2,
  Edit2
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Avatar } from "@/components/ui/Avatar";
import { DeleteModal } from "@/components/ui/DeleteModal";

const SKOR_OPTIONS = ["Sangat Baik", "Baik", "Cukup", "Butuh Perhatian"] as const;

function getSkorBadgeClass(skor: string) {
  switch (skor) {
    case "Sangat Baik":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "Baik":
      return "bg-teal-50 text-teal-800 border-teal-200";
    case "Cukup":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Butuh Perhatian":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export default function PengasuhanCatatanMusyrifPage() {
  const { catatanMusyrifList, deleteCatatanMusyrif, currentUser, activeRole } = useMizan();
  const [searchQuery, setSearchQuery] = useState("");
  const [skorFilter, setSkorFilter] = useState<string>("ALL");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredList = useMemo(() => {
    let list = catatanMusyrifList || [];
    if (activeRole !== "SUPER_ADMIN" && currentUser?.role !== "SUPER_ADMIN") {
      if (currentUser?.gender === "Putra") {
        list = list.filter((c) => c.gender === "Putra");
      } else if (currentUser?.gender === "Putri") {
        list = list.filter((c) => c.gender === "Putri");
      }
    }

    if (skorFilter !== "ALL") {
      list = list.filter((c) => c.adabSosialSkor === skorFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          c.santriName.toLowerCase().includes(q) ||
          c.catatanPerkembangan.toLowerCase().includes(q) ||
          (c.rekomendasiUntukWali || "").toLowerCase().includes(q) ||
          c.musyrifName.toLowerCase().includes(q) ||
          c.periode.toLowerCase().includes(q)
      );
    }

    return list;
  }, [catatanMusyrifList, activeRole, currentUser?.role, currentUser?.gender, skorFilter, searchQuery]);

  return (
    <RoleShell>
      <div className="space-y-4 pb-20">
        <div className="mizan-card p-4 sm:p-6 bg-white space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#FAF7EE] text-[#A8833E] flex items-center justify-center border border-[#C5A059]/40 shadow-xs">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-xl font-bold text-[#172033] tracking-tight">
                  Catatan Musyrif Kamar {currentUser?.role !== "SUPER_ADMIN" && currentUser?.gender ? `(${currentUser.gender})` : ""}
                </h1>
                <p className="text-xs text-[#64748B]">
                  Ulasan perkembangan adab, kemandirian, kebersihan kamar, dan rekomendasi untuk wali santri
                </p>
              </div>
            </div>

            <Link
              href="/bk/catatan-musyrif/catat"
              className="px-4 py-2.5 rounded-2xl bg-[#1B4D3E] hover:bg-[#1B4D3E]/90 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Ulasan</span>
            </Link>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E2EBF4]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama santri, musyrif, periode, atau isi catatan..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] text-xs font-medium text-[#172033] focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {(["ALL", ...SKOR_OPTIONS] as const).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setSkorFilter(sk)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    skorFilter === sk
                      ? "bg-[#1B4D3E] text-white shadow-xs"
                      : "bg-[#FAF7EE] text-[#64748B] hover:text-[#172033]"
                  }`}
                >
                  {sk === "ALL" ? "Semua Penilaian" : sk}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredList.length === 0 ? (
            <div className="col-span-full p-8 text-center bg-white rounded-3xl border border-[#E2EBF4] text-[#64748B] space-y-2">
              <ClipboardList className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-xs font-semibold">Belum ada catatan musyrif yang sesuai</p>
            </div>
          ) : (
            filteredList.map((c) => (
              <div key={c.id} className="mizan-card p-4 bg-white flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        initials={c.santriName.substring(0, 2).toUpperCase()}
                        name={c.santriName}
                        gender={c.gender}
                        size="md"
                        variant={c.gender === "Putra" ? "primary" : "gold"}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-xs sm:text-sm font-bold text-[#172033] truncate">{c.santriName}</h3>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-black shrink-0 ${
                              c.gender === "Putra" ? "bg-blue-100 text-blue-800" : "bg-pink-100 text-pink-800"
                            }`}
                          >
                            {c.gender === "Putra" ? "L" : "P"}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#64748B] flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {c.periode}
                        </span>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 ${getSkorBadgeClass(c.adabSosialSkor)}`}>
                      {c.adabSosialSkor}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    <div className="p-2 rounded-xl bg-[#FAF7EE] border border-[#E2E8F0]">
                      <span className="text-[#94A3B8] block">Adab Sosial</span>
                      <span className="font-bold text-[#172033]">{c.adabSosialSkor}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-[#FAF7EE] border border-[#E2E8F0]">
                      <span className="text-[#94A3B8] block">Kemandirian</span>
                      <span className="font-bold text-[#172033]">{c.kemandirianSkor}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-[#FAF7EE] border border-[#E2E8F0]">
                      <span className="text-[#94A3B8] block">Kebersihan</span>
                      <span className="font-bold text-[#172033]">{c.kebersihanKamarSkor}</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAF7EE] text-xs space-y-1.5">
                    <p className="text-[#172033] leading-relaxed">{c.catatanPerkembangan}</p>
                    {c.rekomendasiUntukWali && (
                      <p className="text-[11px] font-semibold text-[#1B4D3E] pt-1 border-t border-[#D4C9B5]/40">
                        Rekomendasi Wali: {c.rekomendasiUntukWali}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E2EBF4] flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span className="truncate">Musyrif: {c.musyrifName}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Link
                      href={`/bk/catatan-musyrif/catat?id=${encodeURIComponent(c.id)}`}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#FAF7EE] transition-colors"
                      title="Edit Catatan"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: c.id, name: c.santriName })}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Hapus Catatan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <DeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setIsDeleting(true);
          await deleteCatatanMusyrif(deleteTarget.id);
          setIsDeleting(false);
          setDeleteTarget(null);
        }}
        title="Hapus Catatan Musyrif"
        message={deleteTarget ? `Yakin ingin menghapus catatan musyrif untuk ${deleteTarget.name}?` : undefined}
        isLoading={isDeleting}
      />
    </RoleShell>
  );
}
