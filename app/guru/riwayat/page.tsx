"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Plus,
  Trash2,
  Calendar,
  Paperclip,
  Edit3
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { getWIBDate } from "@/lib/date-utils";
import { RoleShell } from "@/components/RoleShell";
import { Card, CardSub } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { DeleteModal } from "@/components/ui/DeleteModal";

export default function GuruRiwayatPage() {
  const router = useRouter();
  const { penilaianList, currentUser, deletePenilaian } = useMizan();
  const [activeTab, setActiveTab] = useState<"today" | "week" | "all">("today");
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const myPenilaian = penilaianList.filter(
    (p) => p.guruName === currentUser.name || p.guruId === currentUser.id
  );

  const todayWIB = getWIBDate();
  const [todayY, todayM, todayD] = todayWIB.split("-").map(Number);
  const todayUtcMs = Date.UTC(todayY, todayM - 1, todayD);

  const filteredList = myPenilaian.filter((item) => {
    const itemDate = item.dateKey || (item.rawCreatedAt ? getWIBDate(item.rawCreatedAt) : "");
    if (activeTab === "today") {
      return itemDate === todayWIB || item.dateKey === "today";
    }
    if (activeTab === "week") {
      if (item.dateKey === "today" || item.dateKey === "week") return true;
      if (/^\d{4}-\d{2}-\d{2}$/.test(itemDate)) {
        const [iy, im, id] = itemDate.split("-").map(Number);
        const diffDays = (todayUtcMs - Date.UTC(iy, im - 1, id)) / (1000 * 60 * 60 * 24);
        return diffDays >= 0 && diffDays < 7;
      }
      return false;
    }
    return true;
  });

  const formatScore = (score: number) => {
    const formatted = Math.abs(score).toFixed(3);
    return score > 0 ? `+${formatted}` : `-${formatted}`;
  };

  return (
    <RoleShell>
      <div className="w-full space-y-4 overflow-x-hidden pb-36">
        <div className="mizan-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033] tracking-tight">
              Riwayat Penilaian
            </h1>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Catatan perilaku santri yang telah Anda input
            </p>
          </div>

          <Link
            href="/guru/input-penilaian"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-full mizan-btn-primary text-xs font-bold shrink-0"
          >
            <span>Input</span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full mizan-pill bg-white max-w-xs text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className={`flex-1 py-1.5 px-3 rounded-full transition-all ${
              activeTab === "today"
                ? "bg-[#1B4D3E] text-white shadow-xs"
                : "text-[#64748B] hover:text-[#172033]"
            }`}
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("week")}
            className={`flex-1 py-1.5 px-3 rounded-full transition-all ${
              activeTab === "week"
                ? "bg-[#1B4D3E] text-white shadow-xs"
                : "text-[#64748B] hover:text-[#172033]"
            }`}
          >
            Minggu
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`flex-1 py-1.5 px-3 rounded-full transition-all ${
              activeTab === "all"
                ? "bg-[#1B4D3E] text-white shadow-xs"
                : "text-[#64748B] hover:text-[#172033]"
            }`}
          >
            Semua
          </button>
        </div>

        {filteredList.length === 0 ? (
          <EmptyState
            title="Belum Ada Catatan"
            description="Tidak ada catatan penilaian pada periode yang Anda pilih."
            action={{
              label: "Input Penilaian",
              onClick: () => router.push("/guru/input-penilaian")
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {filteredList.map((item) => (
              <CardSub
                key={item.id}
                className="p-3.5 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-1 rounded-xl text-xs font-mono font-black shrink-0 ${
                        item.type === "HASANAH"
                          ? "bg-[#ECFDF5] text-[#065F46]"
                          : "bg-[#FEF2F2] text-[#991B1B]"
                      }`}
                    >
                      {formatScore(item.score)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-[#172033] truncate">
                        {item.santriName}
                      </p>
                      <p className="text-[10px] text-[#94A3B8] font-mono truncate">
                        {item.santriClass}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Link
                      href={`/guru/input-penilaian?editId=${encodeURIComponent(item.id)}`}
                      className="p-1.5 rounded-full text-[#64748B] hover:text-[#1B4D3E] hover:bg-[#ECFDF5] transition-colors"
                      title="Edit catatan ini"
                      aria-label={`Edit catatan ${item.santriName}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: item.id, name: item.santriName })}
                      className="p-1.5 rounded-full text-[#94A3B8] hover:text-[#DC2626] hover:bg-red-50 transition-colors cursor-pointer"
                      title="Hapus catatan ini"
                      aria-label={`Hapus catatan ${item.santriName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs font-semibold text-[#172033] line-clamp-2 leading-snug">
                  {item.indicatorText}
                </p>

                {item.notes && (
                  <p className="text-[11px] text-[#64748B] italic mt-1 line-clamp-1">
                    &quot;{item.notes}&quot;
                  </p>
                )}

                <div className="mt-2.5 pt-2 border-t border-[#E2EBF4] flex items-center justify-between text-[10px] text-[#94A3B8]">
                  <span className="truncate max-w-[150px]">{item.unsurName}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3" />
                    <span>{item.createdAt}</span>
                  </span>
                </div>
              </CardSub>
            ))}
          </div>
        )}
      </div>

      <DeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deletePenilaian(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        title="Hapus Catatan Penilaian"
        message={
          deleteTarget
            ? `Yakin ingin menghapus catatan penilaian untuk ${deleteTarget.name}?`
            : undefined
        }
      />
    </RoleShell>
  );
}
