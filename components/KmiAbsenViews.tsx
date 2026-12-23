"use client";

import React from "react";
import { Info } from "lucide-react";
import type { KesehatanRecord, PerizinanRecord, Santri } from "@/lib/mock-data";
import type { KmiAbsensiStatus } from "@/lib/kmi-types";
import { getKmiStatusBadgeClass, getSantriExternalHints } from "@/lib/kmi-utils";
import { Card } from "@/components/ui/Card";

const STATUSES: KmiAbsensiStatus[] = ["Hadir", "Terlambat", "Izin", "Sakit", "Alpa"];

interface KmiAbsenSesiGridProps {
  santriList: Santri[];
  selectedDate: string;
  selectedJp: number;
  perizinanList: PerizinanRecord[];
  kesehatanList: KesehatanRecord[];
  getCellStatus: (santriId: string, jpSlot: number) => KmiAbsensiStatus | undefined;
  setCellStatus: (santriId: string, jpSlot: number, status: KmiAbsensiStatus) => void;
}

export function KmiAbsenSesiGrid({
  santriList,
  selectedDate,
  selectedJp,
  perizinanList,
  kesehatanList,
  getCellStatus,
  setCellStatus,
}: KmiAbsenSesiGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
      {santriList.map((s) => {
        const curStatus = getCellStatus(s.id, selectedJp);
        const hints = getSantriExternalHints(s.id, selectedDate, perizinanList, kesehatanList);
        return (
          <Card key={s.id} className="p-3.5 space-y-2.5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#172033] dark:text-slate-100 truncate">{s.name}</p>
              <p className="text-[11px] text-[#64748B]">
                {s.nis} | Kelas {s.class}
              </p>
            </div>

            {(hints.hasIzinPengasuhan || hints.hasPoskestren) && (
              <div className="flex flex-wrap gap-1">
                {hints.hasIzinPengasuhan && (
                  <span
                    title={hints.izinDetail}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200"
                  >
                    <Info className="w-3 h-3" />
                    {hints.izinLabel}
                  </span>
                )}
                {hints.hasPoskestren && (
                  <span
                    title={hints.kesehatanDetail}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200"
                  >
                    <Info className="w-3 h-3" />
                    {hints.kesehatanLabel}
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-5 gap-1">
              {STATUSES.map((st) => {
                const active = curStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    title={st}
                    onClick={() => setCellStatus(s.id, selectedJp, st)}
                    className={`px-1 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold border cursor-pointer transition-colors truncate ${
                      active
                        ? getKmiStatusBadgeClass(st)
                        : "bg-[#F8FAFC] dark:bg-slate-800 border-[#E2EBF4] dark:border-slate-700 text-[#64748B]"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

interface KmiAbsenMatriksTableProps {
  santriList: Santri[];
  selectedDate: string;
  slotsArray: number[];
  perizinanList: PerizinanRecord[];
  kesehatanList: KesehatanRecord[];
  getCellStatus: (santriId: string, jpSlot: number) => KmiAbsensiStatus | undefined;
  setCellStatus: (santriId: string, jpSlot: number, status: KmiAbsensiStatus) => void;
}

export function KmiAbsenMatriksTable({
  santriList,
  selectedDate,
  slotsArray,
  perizinanList,
  kesehatanList,
  getCellStatus,
  setCellStatus,
}: KmiAbsenMatriksTableProps) {
  return (
    <Card className="p-3 sm:p-4 overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-[#E2EBF4] dark:border-slate-800 text-left text-[11px] text-[#64748B] uppercase">
            <th className="py-2 pr-3">Santri</th>
            <th className="py-2 pr-3">Info Pondok</th>
            {slotsArray.map((slot) => (
              <th key={slot} className="py-2 px-2 text-center">
                JP {slot}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
          {santriList.map((s) => {
            const hints = getSantriExternalHints(s.id, selectedDate, perizinanList, kesehatanList);
            return (
              <tr key={s.id}>
                <td className="py-2.5 pr-3 font-bold text-[#172033] dark:text-slate-100 whitespace-nowrap">
                  <div>{s.name}</div>
                  <div className="text-[10px] font-normal text-[#64748B]">{s.nis}</div>
                </td>
                <td className="py-2.5 pr-3">
                  <div className="flex flex-col gap-1">
                    {hints.hasIzinPengasuhan && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                        {hints.izinLabel}
                      </span>
                    )}
                    {hints.hasPoskestren && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200 whitespace-nowrap">
                        {hints.kesehatanLabel}
                      </span>
                    )}
                  </div>
                </td>
                {slotsArray.map((slot) => {
                  const st = getCellStatus(s.id, slot);
                  return (
                    <td key={slot} className="py-2 px-1.5 text-center">
                      <select
                        value={st || ""}
                        onChange={(e) => {
                          const val = e.target.value as KmiAbsensiStatus;
                          if (val) setCellStatus(s.id, slot, val);
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${getKmiStatusBadgeClass(st)}`}
                      >
                        <option value="">-</option>
                        {STATUSES.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
