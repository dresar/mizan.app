"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Folder,
  Layers,
  Search,
  ChevronRight,
  Sparkles,
  List,
  LayoutGrid,
  Edit2,
  Trash2
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { DeleteModal } from "@/components/ui/DeleteModal";
import { INITIAL_CATEGORIES } from "@/lib/mock-data";

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string; lightBg: string }> = {
  A: { bg: "bg-[#1B4D3E]", text: "text-[#1B4D3E]", border: "border-[#1B4D3E]/30", lightBg: "bg-[#ECFDF5]" },
  B: { bg: "bg-[#C5A059]", text: "text-[#A8833E]", border: "border-[#C5A059]/40", lightBg: "bg-[#FAF7EE]" },
  C: { bg: "bg-blue-600", text: "text-blue-700", border: "border-blue-200", lightBg: "bg-blue-50" },
  D: { bg: "bg-violet-600", text: "text-violet-700", border: "border-violet-200", lightBg: "bg-violet-50" },
  E: { bg: "bg-orange-600", text: "text-orange-700", border: "border-orange-200", lightBg: "bg-orange-50" }
};

export default function AdminKategoriPelanggaranPage() {
  const router = useRouter();
  const { categories, deleteCategory } = useMizan();
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    code?: string;
    name?: string;
    isLoading?: boolean;
  }>({ isOpen: false });

  const handleConfirmDelete = async () => {
    if (!deleteModalState.code) return;
    setDeleteModalState((prev) => ({ ...prev, isLoading: true }));
    try {
      await deleteCategory(deleteModalState.code);
      setDeleteModalState({ isOpen: false });
    } finally {
      setDeleteModalState((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const effectiveCategories = useMemo(() => {
    return categories && categories.length > 0 ? categories : INITIAL_CATEGORIES;
  }, [categories]);

  const categoriesOverview = useMemo(() => {
    return effectiveCategories.map((cat) => {
      const unsursCount = cat.unsurs.length;
      let totalIndicators = 0;
      let hasanahCount = 0;
      let sayyiahCount = 0;

      cat.unsurs.forEach((u) => {
        u.indicators.forEach((ind) => {
          totalIndicators++;
          if (ind.type === "HASANAH") {
            hasanahCount++;
          } else {
            sayyiahCount++;
          }
        });
      });

      const topUnsurs = cat.unsurs.slice(0, 3).map((u) => u.name);

      const colorScheme =
        CATEGORY_COLORS[cat.code] || {
          bg: "bg-[#1B4D3E]",
          text: "text-[#1B4D3E]",
          border: "border-[#1B4D3E]/30",
          lightBg: "bg-[#ECFDF5]"
        };

      return {
        code: cat.code,
        name: cat.name,
        unsursCount,
        totalIndicators,
        hasanahCount,
        sayyiahCount,
        topUnsurs,
        colorScheme
      };
    });
  }, [effectiveCategories]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return categoriesOverview;
    return categoriesOverview.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.code.toLowerCase().includes(q) ||
        cat.topUnsurs.some((u) => u.toLowerCase().includes(q))
    );
  }, [categoriesOverview, searchQuery]);

  const totalAllUnsurs = useMemo(() => {
    return effectiveCategories.reduce((sum, c) => sum + c.unsurs.length, 0);
  }, [effectiveCategories]);

  const totalAllIndicators = useMemo(() => {
    return effectiveCategories.reduce((sum, c) => {
      return sum + c.unsurs.reduce((uSum, u) => uSum + u.indicators.length, 0);
    }, 0);
  }, [effectiveCategories]);

  return (
    <RoleShell>
      <div className="w-full space-y-4 pb-36">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-serif font-black text-[#172033] tracking-tight">
              Master Kategori & Indikator Penilaian
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Pilih salah satu kategori utama di bawah untuk mengelola unsur dan rincian indikator penilaian santri
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/admin/kategori-pelanggaran/kategori"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white border border-[#E2EBF4] text-[#172033] text-xs font-bold hover:bg-[#FAF7EE] transition-colors shadow-2xs"
            >
              <Folder className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>Kategori</span>
            </Link>

            <Link
              href="/admin/kategori-pelanggaran/unsur"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white border border-[#E2EBF4] text-[#172033] text-xs font-bold hover:bg-[#FAF7EE] transition-colors shadow-2xs"
            >
              <Layers className="w-3.5 h-3.5 text-[#1B4D3E]" />
              <span>Unsur</span>
            </Link>

            <Link
              href="/admin/kategori-pelanggaran/indikator"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] transition-colors shadow-xs"
            >
              <span>Indikator</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4] shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] block">
              Total Kategori
            </span>
            <div className="text-xl font-black font-mono text-[#172033] mt-0.5">
              {effectiveCategories.length} <span className="text-xs font-normal text-[#94A3B8]">Kategori</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4] shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1B4D3E] block">
              Total Unsur Penilaian
            </span>
            <div className="text-xl font-black font-mono text-[#1B4D3E] mt-0.5">
              {totalAllUnsurs} <span className="text-xs font-normal text-[#94A3B8]">Unsur</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4] shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#A8833E] block">
              Total Indikator Skor
            </span>
            <div className="text-xl font-black font-mono text-[#A8833E] mt-0.5">
              {totalAllIndicators} <span className="text-xs font-normal text-[#94A3B8]">Indikator</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#E2EBF4] shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#065F46] block">
              Mode Penilaian
            </span>
            <div className="text-xs font-bold text-[#065F46] mt-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hasanah & Sayyi&apos;ah</span>
            </div>
          </div>
        </div>

        <Card className="p-3 sm:p-4 bg-white">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Cari kategori atau unsur penilaian..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs font-semibold bg-[#EEF2F6] border border-transparent rounded-xl text-[#172033] focus:bg-white focus:border-[#1B4D3E] focus:outline-none transition-colors"
              />
            </div>

            <div className="flex items-center gap-1 bg-[#EEF2F6] p-1 rounded-xl self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewMode === "list"
                    ? "bg-white text-[#1B4D3E] shadow-2xs"
                    : "text-[#64748B] hover:text-[#172033]"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Daftar</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewMode === "grid"
                    ? "bg-white text-[#1B4D3E] shadow-2xs"
                    : "text-[#64748B] hover:text-[#172033]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Kotak</span>
              </button>
            </div>
          </div>
        </Card>

        {viewMode === "list" ? (
          <div className="mizan-card overflow-hidden bg-white border border-[#E2EBF4]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2EBF4] bg-[#F8FAFC] text-[#64748B] font-bold text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-3.5 text-center w-14">Kode</th>
                    <th className="py-3 px-3.5">Nama Kategori</th>
                    <th className="py-3 px-3.5 text-center">Unsur</th>
                    <th className="py-3 px-3.5 text-center">Hasanah</th>
                    <th className="py-3 px-3.5 text-center">Sayyi&apos;ah</th>
                    <th className="py-3 px-3.5">Contoh Unsur</th>
                    <th className="py-3 px-3.5 text-center w-40">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EBF4]">
                  {filteredCategories.map((cat) => (
                    <tr key={cat.code} className="hover:bg-[#FAF7EE]/60 transition-colors">
                      <td className="py-3.5 px-3.5 text-center">
                        <span className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono font-black text-sm text-white ${cat.colorScheme.bg}`}>
                          {cat.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5">
                        <span className="font-bold text-[#172033] block text-sm">
                          {cat.name}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">
                          Kategori Utama {cat.code}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 text-center font-mono font-bold text-[#172033]">
                        {cat.unsursCount}
                      </td>
                      <td className="py-3.5 px-3.5 text-center">
                        <span className="font-mono font-bold text-[#065F46] bg-[#ECFDF5] px-2 py-0.5 rounded-full">
                          {cat.hasanahCount}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 text-center">
                        <span className="font-mono font-bold text-red-600 bg-[#FEF2F2] px-2 py-0.5 rounded-full">
                          {cat.sayyiahCount}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5">
                        <span className="text-[11px] text-[#64748B] line-clamp-1">
                          {cat.topUnsurs.join(", ") || "-"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3.5 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <Link
                            href={`/admin/kategori-pelanggaran/${cat.code}`}
                            className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white hover:bg-[#153e32] text-xs font-bold transition-colors"
                          >
                            Detail
                          </Link>
                          <Link
                            href={`/admin/kategori-pelanggaran/kategori?editCode=${encodeURIComponent(cat.code)}`}
                            className="p-1.5 rounded-xl bg-[#EEF2F6] text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#FAF7EE] transition-colors"
                            title="Edit Kategori"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteModalState({ isOpen: true, code: cat.code, name: cat.name })}
                            className="p-1.5 rounded-xl bg-red-50 text-red-500 hover:text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                            title="Hapus Kategori"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCategories.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-[#94A3B8]">
                        Tidak ada kategori yang sesuai dengan kata kunci pencarian
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {filteredCategories.map((cat) => (
              <div
                key={cat.code}
                onClick={() => router.push(`/admin/kategori-pelanggaran/${cat.code}`)}
                className="group cursor-pointer p-5 rounded-2xl bg-white border border-[#E2EBF4] hover:border-[#1B4D3E] hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                    <div className="flex items-center gap-3">
                      <div className={`w-11 h-11 rounded-2xl ${cat.colorScheme.bg} text-white flex items-center justify-center font-mono font-black text-lg shadow-sm shrink-0`}>
                        {cat.code}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] block">
                          Kategori Utama {cat.code}
                        </span>
                        <h2 className="text-base font-bold text-[#172033] group-hover:text-[#1B4D3E] transition-colors">
                          {cat.name}
                        </h2>
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-[#EEF2F6] group-hover:bg-[#1B4D3E] text-[#64748B] group-hover:text-white transition-all">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 my-3 text-center">
                    <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8] block">
                        Unsur
                      </span>
                      <span className="text-sm font-black font-mono text-[#172033]">
                        {cat.unsursCount}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#065F46] block">
                        Hasanah
                      </span>
                      <span className="text-sm font-black font-mono text-[#065F46]">
                        {cat.hasanahCount}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-red-600 block">
                        Sayyi&apos;ah
                      </span>
                      <span className="text-sm font-black font-mono text-red-600">
                        {cat.sayyiahCount}
                      </span>
                    </div>
                  </div>

                  {cat.topUnsurs.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8] block">
                        Contoh Unsur Penilaian:
                      </span>
                      <ul className="space-y-1">
                        {cat.topUnsurs.map((u, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-[#64748B] line-clamp-1 flex items-center gap-1.5"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#CBD5E1]" />
                            <span>{u}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs font-bold text-[#1B4D3E]">
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Link
                      href={`/admin/kategori-pelanggaran/kategori?editCode=${encodeURIComponent(cat.code)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF2F6] text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#FAF7EE] transition-colors text-[11px] font-bold"
                      title="Edit Kategori"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit</span>
                    </Link>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteModalState({ isOpen: true, code: cat.code, name: cat.name });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors text-[11px] font-bold cursor-pointer"
                      title="Hapus Kategori"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  </div>
                  <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    <span>Detail</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}

            {filteredCategories.length === 0 && (
              <div className="col-span-full py-12 text-center text-xs text-[#94A3B8] bg-white rounded-2xl border border-[#E2EBF4]">
                Tidak ada kategori yang sesuai dengan kata kunci pencarian
              </div>
            )}
          </div>
        )}
      </div>

      <DeleteModal
        isOpen={deleteModalState.isOpen}
        onClose={() => setDeleteModalState({ isOpen: false })}
        onConfirm={handleConfirmDelete}
        title="Hapus Kategori"
        message={
          deleteModalState.name
            ? `Hapus kategori "${deleteModalState.name}" (${deleteModalState.code}) beserta seluruh unsur dan indikatornya?`
            : undefined
        }
        isLoading={deleteModalState.isLoading}
      />
    </RoleShell>
  );
}