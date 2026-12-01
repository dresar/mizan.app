"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  BookOpen,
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

export default function PengasuhanTahfidzPage() {
  const { tahfidzList, deleteTahfidz, currentUser } = useMizan();
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredTahfidz = useMemo(() => {
    let list = tahfidzList;
    if (currentUser?.role !== "SUPER_ADMIN") {
      if (currentUser?.gender === "Putra") {
        list = list.filter((t) => t.gender === "Putra");
      } else if (currentUser?.gender === "Putri") {
        list = list.filter((t) => t.gender === "Putri");
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) =>
          t.santriName.toLowerCase().includes(q) ||
          t.surahName.toLowerCase().includes(q)
      );
    }
    return list;
  }, [tahfidzList, currentUser?.role, currentUser?.gender, searchQuery]);

  return (
    <RoleShell>
      <div className="space-y-4 pb-20">
        <div className="mizan-card p-4 sm:p-6 bg-white space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shadow-xs">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-xl font-bold text-[#172033] tracking-tight">
                  Progres Tahfidz & Al-Qur&apos;an {currentUser?.role !== "SUPER_ADMIN" && currentUser?.gender ? `(${currentUser.gender})` : ""}
                </h1>
                <p className="text-xs text-[#64748B]">
                  Pencatatan setoran hafalan harian, kelancaran, target juz, dan bimbingan musyrif
                </p>
              </div>
            </div>

            <Link
              href="/bk/tahfidz/tambah"
              className="px-4 py-2.5 rounded-2xl bg-[#1B4D3E] hover:bg-[#1B4D3E]/90 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </Link>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari santri atau surat..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF7EE] border border-[#D4C9B5] text-xs font-medium text-[#172033] focus:outline-hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredTahfidz.length === 0 ? (
            <div className="col-span-full p-8 text-center bg-white rounded-3xl border border-[#E2EBF4] text-[#64748B] space-y-2">
              <BookOpen className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-xs font-semibold">Belum ada riwayat setoran tahfidz</p>
            </div>
          ) : (
            filteredTahfidz.map((t) => (
              <div key={t.id} className="mizan-card p-4 bg-white flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        initials={t.santriName.substring(0, 2).toUpperCase()}
                        size="md"
                        variant={t.gender === "Putra" ? "primary" : "gold"}
                      />
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#172033]">{t.santriName}</h3>
                        <span className="text-[10px] text-[#64748B] flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {t.date}
                        </span>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      Juz {t.juz}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAF7EE] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[#94A3B8]">Surat / Ayat:</span>
                      <span className="font-bold text-[#172033]">
                        {t.surahName} (Ayat {t.ayatStart}-{t.ayatEnd})
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#94A3B8]">Predikat Kelancaran:</span>
                      <span className="font-semibold text-emerald-700">{t.predikat}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#94A3B8]">Kuantitas:</span>
                      <span className="text-[#172033]">{t.halaman} Halaman</span>
                    </div>

                    {t.catatanUstadz && (
                      <p className="text-[#172033] italic pt-1 border-t border-[#D4C9B5]/40">
                        &ldquo;{t.catatanUstadz}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E2EBF4] flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span>Penyimak: {t.ustadzName}</span>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/bk/tahfidz/tambah?id=${encodeURIComponent(t.id)}`}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#FAF7EE] transition-colors"
                      title="Edit Setoran"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: t.id, name: `${t.santriName} (${t.surahName})` })}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Hapus Setoran"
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
          await deleteTahfidz(deleteTarget.id);
          setIsDeleting(false);
          setDeleteTarget(null);
        }}
        title="Hapus Setoran Tahfidz"
        message={deleteTarget ? `Yakin ingin menghapus catatan setoran ${deleteTarget.name}?` : undefined}
        isLoading={isDeleting}
      />
    </RoleShell>
  );
}
