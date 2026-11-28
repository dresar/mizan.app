"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { ArrowLeft, FileSpreadsheet, Save, Loader2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Santri } from "@/lib/mock-data";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";

export default function AdminSantriImportPage() {
  const router = useRouter();
  const { importSantriBatch, showToast } = useMizan();
  const [importPreview, setImportPreview] = useState<Array<Partial<Santri>>>([]);
  const [importFileName, setImportFileName] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  const parseCsvText = (text: string) => {
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length === 0) return;

    const parsed: Array<Partial<Santri>> = [];
    const startIndex = lines[0].toLowerCase().includes("nis") ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim().replace(/^"|"$/g, ""));
      if (parts.length >= 2 && parts[0] && parts[1]) {
        const nis = parts[0];
        const name = parts[1];
        const gender = parts[2] === "Putri" ? "Putri" : "Putra";
        const cls = parts[3] || (gender === "Putra" ? "1A" : "1C");
        const waliName = parts[4] || "";
        const waliPhone = parts[5] || "";
        const baseScore = parseFloat(parts[6]) || 70.0;

        parsed.push({
          nis,
          name,
          gender,
          class: cls,
          waliName,
          waliPhone,
          baseScore,
          currentScore: baseScore,
          status: "Baik"
        });
      }
    }

    setImportPreview(parsed);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFileName(file.name);
    const lowerName = file.name.toLowerCase();

    if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = new Uint8Array(event.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheet = workbook.SheetNames[0];
          const rows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets[firstSheet], { defval: "" });
          const parsed = rows
            .map((item) => {
              const genderRaw = String(item.gender || item.Gender || "Putra").trim();
              const gender = (genderRaw === "Putri" || genderRaw === "P" ? "Putri" : "Putra") as "Putra" | "Putri";
              const baseScore = parseFloat(item.base_score || item.baseScore || item.skor || 70.0) || 70.0;
              return {
                nis: String(item.nis || item.NIS || item.stambuk || item.stbk || "").trim(),
                name: String(item.name || item.nama || item["Nama Santri"] || "").trim(),
                gender,
                class: String(item.class || item.kelas || item.Kelas || (gender === "Putra" ? "1A" : "1C")).trim(),
                waliName: String(item.wali_name || item.waliName || item["Wali Santri"] || "").trim(),
                waliPhone: String(item.wali_phone || item.waliPhone || item["No HP Wali"] || "").trim(),
                baseScore,
                currentScore: baseScore,
                status: "Baik" as const
              };
            })
            .filter((s) => s.nis && s.name);
          setImportPreview(parsed);
        } catch {
          showToast("Format berkas Excel tidak valid", "error");
        }
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (file.name.endsWith(".json")) {
        try {
          const json = JSON.parse(text);
          const list = Array.isArray(json)
            ? json
            : json.santri || json.data?.santri || [];
          const parsed = list
            .map((item: any) => ({
              nis: String(item.nis || item.stbk || ""),
              name: String(item.name || ""),
              gender: (item.gender === "Putri" ? "Putri" : "Putra") as "Putra" | "Putri",
              class: String(item.class || item.kelas || "1A"),
              waliName: item.waliName || item.wali_name || "",
              waliPhone: item.waliPhone || item.wali_phone || "",
              asrama: item.asrama || "",
              kamar: item.kamar || "",
              baseScore: parseFloat(item.baseScore || item.base_score || 70.0),
              currentScore: parseFloat(item.currentScore || item.current_score || item.baseScore || 70.0),
              status: (item.status || "Baik") as "Baik" | "Peringatan" | "Bahaya"
            }))
            .filter((s: any) => s.nis && s.name);
          setImportPreview(parsed);
          return;
        } catch {
          showToast("Format berkas JSON tidak valid", "error");
        }
      }
      parseCsvText(text);
    };
    reader.readAsText(file);
  };

  const handleExecuteImport = async () => {
    if (importPreview.length === 0) return;
    setIsImporting(true);
    const res = await importSantriBatch(importPreview);
    setIsImporting(false);
    if (res.success) {
      router.push("/admin/santri");
    }
  };

  return (
    <RoleShell>
      <div className="max-w-3xl mx-auto space-y-4 pb-28">
        <div>
          <Link
            href="/admin/santri"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        <Card className="p-5 sm:p-6 bg-white space-y-4">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FAF7EE] text-[#A8833E] flex items-center justify-center border border-[#C5A059]/30">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-serif font-black text-[#172033]">
                Impor Berkas Data Santri
              </h1>
              <p className="text-xs text-[#64748B]">
                Unggah file Excel (.xlsx), CSV, atau cadangan JSON untuk impor massal
              </p>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#F8FAFC] border-2 border-dashed border-[#CBD5E1] text-center space-y-3">
            <FileSpreadsheet className="w-10 h-10 text-[#A8833E] mx-auto" />
            <p className="text-xs font-bold text-[#172033]">
              Pilih file Excel (.xlsx), CSV, atau JSON cadangan
            </p>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/json"
              onChange={handleFileChange}
              className="text-xs text-[#64748B] mx-auto block file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#1B4D3E] file:text-white hover:file:bg-[#153e32]"
            />
            {importFileName && (
              <p className="text-xs text-[#065F46] font-bold">
                Berkas terpilih: {importFileName}
              </p>
            )}
          </div>

          {importPreview.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#172033]">
                  Pratinjau Data ({importPreview.length} santri):
                </span>
                <span className="text-[11px] text-[#065F46] font-bold">Format Valid</span>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1.5 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4]">
                {importPreview.map((item, idx) => (
                  <div
                    key={`${item.nis}-${idx}`}
                    className="text-xs p-2 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between"
                  >
                    <span className="font-semibold text-[#172033]">
                      {item.name} ({item.nis})
                    </span>
                    <span className="text-[#64748B] font-mono text-[11px]">
                      {item.class} • {item.gender}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Link
              href="/admin/santri"
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-[#64748B] bg-[#EEF2F6] hover:bg-[#E2E8F0]"
            >
              Batal
            </Link>
            <button
              type="button"
              disabled={importPreview.length === 0 || isImporting}
              onClick={handleExecuteImport}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1B4D3E] hover:bg-[#153e32] disabled:opacity-50 cursor-pointer"
            >
              {isImporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Simpan</span>
            </button>
          </div>
        </Card>
      </div>
    </RoleShell>
  );
}
