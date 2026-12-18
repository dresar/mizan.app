import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import type { AppSettings, Santri } from "./mock-data";
import type { KmiAbsensiRecord, KmiHolidayRecord, KmiPenilaianRecord } from "./kmi-types";
import { calculateKmiStatsForSantri, formatKmiScore3 } from "./kmi-utils";
import { KOP_SURAT_BASE64 } from "./kop-surat-base64";

export function exportKmiRekapExcel(
  santriList: Santri[],
  absensiList: KmiAbsensiRecord[],
  penilaianList: KmiPenilaianRecord[],
  holidays: KmiHolidayRecord[],
  settings: AppSettings | undefined,
  label = "Semua_Unit"
): void {
  const rekapRows = santriList.map((s, idx) => {
    const st = calculateKmiStatsForSantri(s, absensiList, holidays, settings);
    return {
      No: idx + 1,
      NIS: s.nis,
      "Nama Santri": s.name,
      Kelas: s.class,
      Unit: s.gender,
      "Skor KMI": formatKmiScore3(st.kmiScore),
      "Status KMI": st.statusInfo.status,
      "Hadir (JP)": st.hadirJp,
      "Izin (JP)": st.izinJp,
      "Sakit (JP)": st.sakitJp,
      "Alpa (JP)": st.alpaJp,
      "Wajib (JP)": st.wajibJp,
      "Kehadiran (%)": `${st.attendancePct.toFixed(2)}%`,
      "Hari Efektif": st.effectiveDays.toFixed(2),
      "Syarat Ujian": st.statusInfo.examWarning ? st.statusInfo.examWarningReason : "Memenuhi Syarat",
    };
  });

  const absRows = absensiList.map((a, idx) => ({
    No: idx + 1,
    Tanggal: a.date,
    "Jam Ke (JP)": `JP ${a.jpSlot}`,
    "Nama Santri": a.santriName,
    Kelas: a.santriClass,
    Unit: a.gender,
    Status: a.status,
    "Dampak Skor": formatKmiScore3(a.scoreImpact),
    Petugas: a.petugasName,
    Catatan: a.notes || "-",
  }));

  const penRows = penilaianList.map((p, idx) => ({
    No: idx + 1,
    Tanggal: p.date,
    "Nama Santri": p.santriName,
    Kelas: p.santriClass,
    Unit: p.gender,
    Jenis: p.type,
    Kategori: p.category,
    Indikator: p.indicatorText,
    Tingkat: p.tingkat,
    "Poin KMI": formatKmiScore3(p.score),
    "Jam Pelajaran": p.jpRange || "-",
    Lokasi: p.location || "-",
    Petugas: p.petugasName,
    Catatan: p.notes || "-",
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rekapRows), "Rekap KMI Santri");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(absRows), "Absensi JP KMI");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(penRows), "Penilaian KMI");

  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  XLSX.writeFile(wb, `Rekap_KMI_${safeLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportKmiRekapPdf(
  santriList: Santri[],
  absensiList: KmiAbsensiRecord[],
  holidays: KmiHolidayRecord[],
  settings: AppSettings | undefined,
  unitTitle = "Semua Unit"
): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  try {
    doc.addImage(KOP_SURAT_BASE64, "JPEG", margin + 35, 4, contentWidth - 70, 26);
  } catch {
    void 0;
  }

  let y = 34;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(23, 32, 51);
  doc.text(`REKAPITULASI AKADEMIK & KEHADIRAN SEKOLAH KMI (${unitTitle.toUpperCase()})`, pageWidth / 2, y, {
    align: "center",
  });
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Dicetak / Diunduh: ${new Date().toLocaleDateString("id-ID")} | Semester: ${settings?.activeSemester || "Ganjil 2026/2027"}`, pageWidth / 2, y, {
    align: "center",
  });

  y += 7;
  const cols = [
    { label: "No", w: 10 },
    { label: "NIS", w: 22 },
    { label: "Nama Santri", w: 54 },
    { label: "Kelas", w: 18 },
    { label: "Skor KMI", w: 22 },
    { label: "Status KMI", w: 32 },
    { label: "H/I/S/A (JP)", w: 36 },
    { label: "Hadir %", w: 20 },
    { label: "Hr Efektif", w: 22 },
    { label: "Syarat Ujian", w: 37 },
  ];

  const drawHeader = (startY: number) => {
    doc.setFillColor(27, 77, 62);
    doc.rect(margin, startY, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    let x = margin + 1.5;
    for (const c of cols) {
      doc.text(c.label, x, startY + 4.8);
      x += c.w;
    }
    return startY + 7;
  };

  y = drawHeader(y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  santriList.forEach((s, i) => {
    if (y > pageHeight - 16) {
      doc.addPage();
      y = drawHeader(14);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
    }

    const st = calculateKmiStatsForSantri(s, absensiList, holidays, settings);
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 6.2, "F");
    }

    doc.setTextColor(23, 32, 51);
    const values = [
      String(i + 1),
      s.nis,
      (s.name || "").slice(0, 30),
      s.class,
      formatKmiScore3(st.kmiScore),
      st.statusInfo.status,
      `${st.hadirJp}/${st.izinJp}/${st.sakitJp}/${st.alpaJp} (${st.wajibJp})`,
      `${st.attendancePct.toFixed(1)}%`,
      `${st.effectiveDays.toFixed(2)} hr`,
      st.statusInfo.examWarning ? "PERINGATAN" : "Memenuhi",
    ];
    let x = margin + 1.5;
    values.forEach((val, idx) => {
      if (idx === 9 && st.statusInfo.examWarning) {
        doc.setTextColor(185, 28, 28);
      } else {
        doc.setTextColor(23, 32, 51);
      }
      doc.text(val, x, y + 4.3);
      x += cols[idx].w;
    });
    y += 6.2;
  });

  if (typeof window === "undefined") return;
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Rekap_KMI_${unitTitle.replace(/[^a-zA-Z0-9]/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 3000);
}

export function appendKmiRaporPage(
  doc: jsPDF,
  santri: Santri,
  kmiAbsensiList: KmiAbsensiRecord[],
  kmiPenilaianList: KmiPenilaianRecord[],
  kmiHolidays: KmiHolidayRecord[],
  settings?: AppSettings
): void {
  doc.addPage();
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  try {
    doc.addImage(KOP_SURAT_BASE64, "JPEG", margin, 4.5, contentWidth, 28.6);
  } catch {
    void 0;
  }

  let y = 38;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(27, 77, 62);
  doc.text("LAPORAN AKADEMIK & KEHADIRAN KURIKULUM (KMI)", pageWidth / 2, y, { align: "center" });

  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${santri.name} (NIS: ${santri.nis}) - Kelas ${santri.class} (${santri.gender})`, pageWidth / 2, y, {
    align: "center",
  });

  const stats = calculateKmiStatsForSantri(santri, kmiAbsensiList, kmiHolidays, settings);
  const myPen = kmiPenilaianList.filter((p) => p.santriId === santri.id).slice(0, 10);

  y += 7;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 235, 244);
  doc.roundedRect(margin, y, contentWidth, 34, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(27, 77, 62);
  doc.text("I. RINGKASAN SKOR & KEHADIRAN JAM PELAJARAN (JP)", margin + 4, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(23, 32, 51);
  doc.text(`Skor Akademik KMI     : ${formatKmiScore3(stats.kmiScore)} Poin`, margin + 4, y + 13);
  doc.text(`Status Pembinaan KMI  : ${stats.statusInfo.status}`, margin + 4, y + 19);
  doc.text(
    `Syarat Kehadiran Ujian: ${stats.statusInfo.examWarning ? `PERINGATAN (${stats.statusInfo.examWarningReason})` : "Memenuhi Syarat"}`,
    margin + 4,
    y + 25
  );

  const rightX = margin + 102;
  doc.text(`Hadir / Wajib JP  : ${stats.hadirJp} / ${stats.wajibJp} JP (${stats.attendancePct.toFixed(2)}%)`, rightX, y + 13);
  doc.text(`Izin / Sakit / Alpa: ${stats.izinJp} / ${stats.sakitJp} / ${stats.alpaJp} JP`, rightX, y + 19);
  doc.text(`Hari Efektif Sekolah: ${stats.effectiveDays.toFixed(2)} Hari`, rightX, y + 25);

  y += 42;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(27, 77, 62);
  doc.text("II. CATATAN PRESTASI & PELANGGARAN AKADEMIK KMI TERKINI", margin, y);

  y += 4;
  doc.setFillColor(27, 77, 62);
  doc.rect(margin, y, contentWidth, 6.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.text("Tanggal", margin + 2, y + 4.5);
  doc.text("Jenis", margin + 26, y + 4.5);
  doc.text("Kategori & Indikator Akademik", margin + 52, y + 4.5);
  doc.text("Poin", margin + contentWidth - 16, y + 4.5);
  y += 6.5;

  doc.setFont("helvetica", "normal");
  if (myPen.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.text("Belum ada catatan prestasi atau pelanggaran akademik KMI pada periode ini.", margin + 2, y + 6);
    y += 12;
  } else {
    myPen.forEach((p, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 6.5, "F");
      }
      doc.setTextColor(23, 32, 51);
      doc.text(p.date || "-", margin + 2, y + 4.5);
      doc.text(p.type === "PRESTASI" ? "Prestasi" : "Pelanggaran", margin + 26, y + 4.5);
      doc.text(`${p.category} - ${p.indicatorText}`.slice(0, 62), margin + 52, y + 4.5);
      doc.text((p.score > 0 ? "+" : "") + formatKmiScore3(p.score), margin + contentWidth - 16, y + 4.5);
      y += 6.5;
    });
  }

  y += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(23, 32, 51);
  doc.text("Mengetahui, Kepala Bagian Kurikulum KMI,", pageWidth - margin - 62, y);
  doc.setFont("helvetica", "bold");
  doc.text("( Bagian Kurikulum KMI )", pageWidth - margin - 62, y + 22);
}
