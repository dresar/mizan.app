"use client";

import React from "react";
import { BookOpen, HeartPulse } from "lucide-react";
import { OrtuShell } from "@/components/OrtuShell";
import { useOrtuSantri } from "@/lib/use-ortu-santri";

export default function OrtuTahfidzPage() {
  const {
    isClient,
    selectedSantri,
    setSelectedSantriId,
    selectSantri,
    clearSelection,
    childTahfidz,
    childKesehatan
  } = useOrtuSantri();

  return (
    <OrtuShell
      isClient={isClient}
      selectedSantri={selectedSantri}
      onSelectSantri={selectSantri}
      onClearSelection={clearSelection}
      onAfterLogin={(id) => setSelectedSantriId(id)}
    >
      {selectedSantri && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/30 flex items-center justify-center text-[#1B4D3E]">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-[#172033]">Tahfidz & Kesehatan</h1>
                <p className="text-[11px] text-[#64748B]">{selectedSantri.name} • {selectedSantri.class}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-[#64748B] block">Juz Terakhir</span>
              <span className="text-sm font-black text-[#1B4D3E]">
                {childTahfidz[0] ? `Juz ${childTahfidz[0].juz}` : "-"}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#172033] uppercase">Setoran Hafalan ({childTahfidz.length})</h2>
              <span className="text-[10px] font-bold text-[#A8833E]">Target {childTahfidz[0]?.targetJuz || 3} Juz</span>
            </div>

            {childTahfidz.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-2xl border border-[#E2EBF4]">
                Belum ada setoran tahfidz tercatat
              </div>
            ) : (
              <div className="space-y-2">
                {childTahfidz.map((t) => (
                  <div key={t.id} className="p-3 rounded-2xl border border-[#E2EBF4] bg-white space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#172033]">
                        {t.surahName} ({t.ayatStart}-{t.ayatEnd})
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                        Juz {t.juz} • {t.predikat}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#64748B]">
                      {t.halaman} Hal • {t.date} • {t.ustadzName}
                    </p>
                    {t.catatanUstadz && (
                      <p className="text-[11px] text-[#172033] italic pt-1 border-t border-[#F1F5F9]">
                        &quot;{t.catatanUstadz}&quot;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-[#E2EBF4] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-[#B91C1C]" />
                <h2 className="text-xs font-bold text-[#172033] uppercase">Kesehatan</h2>
              </div>
              <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                selectedSantri.currentHealthStatus === "Rawat Inap Klinik" || selectedSantri.currentHealthStatus === "Rujuk RS"
                  ? "bg-rose-100 text-rose-800"
                  : selectedSantri.currentHealthStatus === "Istirahat di Kamar"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800"
              }`}>
                {selectedSantri.currentHealthStatus || "Sehat"}
              </span>
            </div>

            {selectedSantri.riwayatAlergi && (
              <p className="text-[11px] text-[#475569] bg-[#FAF7EE] p-2.5 rounded-xl border border-[#C5A059]/30">
                Alergi: {selectedSantri.riwayatAlergi}
              </p>
            )}

            {childKesehatan.length === 0 ? (
              <div className="p-5 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-2xl border border-[#E2EBF4]">
                Tidak ada riwayat sakit poskestren
              </div>
            ) : (
              <div className="space-y-2">
                {childKesehatan.map((k) => (
                  <div key={k.id} className="p-3 rounded-2xl border border-[#E2EBF4] space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#172033]">{k.tanggal}</span>
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-800">
                        {k.statusRawat}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#475569]">{k.keluhan} • {k.diagnosa}</p>
                    <p className="text-[10px] text-[#64748B]">Tindakan: {k.tindakanObat}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </OrtuShell>
  );
}
