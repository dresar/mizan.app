import { jsPDF } from "jspdf";
import {
  Santri,
  PenilaianRecord,
  AbsensiRecord,
  KeaktifanRecord,
  NilaiMateriRecord,
  AppSettings,
  DEFAULT_SETTINGS,
  getSantriDisciplineStatus
} from "./mock-data";
import { KOP_SURAT_BASE64 } from "./kop-surat-base64";
import {
  RAPORT_LOGO_BIRU_BASE64,
  DEFAULT_AVATAR_PUTRA_BASE64,
  DEFAULT_AVATAR_PUTRI_BASE64
} from "./raport-assets-base64";
import type { KmiAbsensiRecord, KmiHolidayRecord, KmiPenilaianRecord } from "./kmi-types";
import { appendKmiRaporPage } from "./kmi-export";

let globalActiveSemester = "Ganjil 2026/2027";
let globalNilaiMateriList: NilaiMateriRecord[] = [];
let globalAppSettings: AppSettings = DEFAULT_SETTINGS;
let globalKmiAbsensi: KmiAbsensiRecord[] = [];
let globalKmiPenilaian: KmiPenilaianRecord[] = [];
let globalKmiHolidays: KmiHolidayRecord[] = [];

export function setGlobalKmiData(
  absensi?: KmiAbsensiRecord[],
  penilaian?: KmiPenilaianRecord[],
  holidays?: KmiHolidayRecord[]
): void {
  if (Array.isArray(absensi)) globalKmiAbsensi = absensi;
  if (Array.isArray(penilaian)) globalKmiPenilaian = penilaian;
  if (Array.isArray(holidays)) globalKmiHolidays = holidays;
}

export function setGlobalAppSettings(settings?: AppSettings): void {
  if (settings) {
    globalAppSettings = settings;
  }
}

export function setGlobalNilaiMateriList(list?: NilaiMateriRecord[]): void {
  if (Array.isArray(list)) {
    globalNilaiMateriList = list;
  }
}

export interface RaporOfficials {
  ketuaPengasuhanPutra?: string;
  ketuaPengasuhanPutri?: string;
  pimpinanPonpesPutra?: string;
  pimpinanPonpesPutri?: string;
}

let globalRaporOfficials: RaporOfficials = {
  ketuaPengasuhanPutra: "",
  ketuaPengasuhanPutri: "",
  pimpinanPonpesPutra: "Ust. H. Ahmad Syukri, Lc.",
  pimpinanPonpesPutri: "Ust. H. Ahmad Syukri, Lc."
};

export function setGlobalActiveSemester(semester?: string): void {
  if (semester && semester.trim()) {
    globalActiveSemester = semester.trim();
  }
}

export function setGlobalRaporOfficials(officials?: RaporOfficials): void {
  if (!officials) return;
  globalRaporOfficials = {
    ketuaPengasuhanPutra: (officials.ketuaPengasuhanPutra || "").trim(),
    ketuaPengasuhanPutri: (officials.ketuaPengasuhanPutri || "").trim(),
    pimpinanPonpesPutra: (officials.pimpinanPonpesPutra || "").trim() || "Ust. H. Ahmad Syukri, Lc.",
    pimpinanPonpesPutri: (officials.pimpinanPonpesPutri || "").trim() || "Ust. H. Ahmad Syukri, Lc."
  };
}

export function getGlobalActiveSemester(): string {
  return globalActiveSemester;
}

function getTodayWIBLabel(): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(new Date());
  } catch {
    return "";
  }
}

function fitPdfText(doc: jsPDF, text: string, maxWidthMm: number): string {
  const clean = (text || "-").trim() || "-";
  if (doc.getTextWidth(clean) <= maxWidthMm) return clean;
  let out = clean;
  while (out.length > 3 && doc.getTextWidth(out + "...") > maxWidthMm) {
    out = out.slice(0, -1);
  }
  return out + "...";
}

function compactAsramaText(asrama?: string, kamar?: string): string {
  const a = (asrama || "Pusat")
    .replace(/^Asrama\s+/i, "")
    .replace(/Kampus\s+/i, "")
    .trim();
  const k = (kamar || "-").replace(/^Kamar\s+/i, "").trim();
  if (!k || k === "-") return a || "Pusat";
  return `${a} / ${k}`;
}

async function resolveAvatarDataUrl(avatarUrl?: string, avatar?: string): Promise<string | null> {
  const candidate = avatarUrl || (avatar && avatar.startsWith("data:") ? avatar : "");
  if (!candidate) return null;
  if (candidate.startsWith("data:image/")) return candidate;
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(candidate);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === "string" ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function renderSantriReportPage(
  doc: jsPDF,
  santri: Santri,
  penilaianList: PenilaianRecord[] = [],
  absensiList: AbsensiRecord[] = [],
  printDate = getTodayWIBLabel(),
  keaktifanList: KeaktifanRecord[] = [],
  resolvedAvatarDataUrl?: string | null,
  semester = globalActiveSemester
): void {
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  try {
    doc.addImage(RAPORT_LOGO_BIRU_BASE64, "PNG", margin + 1, 6, 21, 21);
  } catch {
    void 0;
  }

  const kopCenterX = margin + 24 + (contentWidth - 24) / 2;
  doc.setTextColor(0, 107, 127);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("RAPOR MENTAL", kopCenterX, 11.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.text("PESANTREN MODERN RAUDHATUSSALAM", kopCenterX, 18, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("MAHATO - TAMBUSAI UTARA - ROKAN HULU - RIAU", kopCenterX, 23.8, { align: "center" });

  doc.setDrawColor(0, 107, 127);
  doc.setLineWidth(0.8);
  doc.line(margin, 29, pageWidth - margin, 29);
  doc.setLineWidth(0.25);
  doc.line(margin, 30.2, pageWidth - margin, 30.2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(17, 17, 17);
  doc.text("CATATAN AKHLAK, ADAB & KEDISIPLINAN SANTRI", pageWidth / 2, 36.2, { align: "center" });

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(30, 30, 30);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, 39.5, contentWidth, 31, 1.5, 1.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(17, 17, 17);
  doc.text("IDENTITAS SANTRI", margin + 4, 44.5);

  const photoW = 20;
  const photoH = 25;
  const photoX = pageWidth - margin - photoW - 3;
  const photoY = 42.5;

  const isPutri = santri.gender === "Putri";
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(30, 30, 30);
  doc.setLineWidth(0.35);
  doc.roundedRect(photoX, photoY, photoW, photoH, 1, 1, "FD");

  const avatarCandidate =
    resolvedAvatarDataUrl ||
    (santri.avatarUrl && santri.avatarUrl.startsWith("data:") ? santri.avatarUrl : null) ||
    (santri.avatar && santri.avatar.startsWith("data:") ? santri.avatar : null) ||
    (isPutri ? DEFAULT_AVATAR_PUTRI_BASE64 : DEFAULT_AVATAR_PUTRA_BASE64);

  if (avatarCandidate) {
    try {
      const imgFmt = avatarCandidate.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(avatarCandidate, imgFmt, photoX + 0.5, photoY + 0.5, photoW - 1, photoH - 1);
    } catch {
      void 0;
    }
  }

  const leftLabelX = margin + 4;
  const leftValX = margin + 25;
  const rightLabelX = margin + 81;
  const rightValX = margin + 101;
  const leftValMaxW = rightLabelX - leftValX - 3;
  const rightValMaxW = photoX - rightValX - 3;

  doc.setFontSize(8);
  doc.setTextColor(17, 17, 17);

  const leftRows: [string, string][] = [
    ["Nama", santri.name || "-"],
    ["Stambuk", santri.nis || "-"],
    ["Kelas", `${santri.class || "-"} (${santri.gender || "-"})`],
    ["Asrama", compactAsramaText(santri.asrama, santri.kamar)]
  ];

  const rightRows: [string, string][] = [
    ["Wali", santri.waliName || "-"],
    ["Kontak", santri.waliPhone || "-"],
    ["Semester", (semester || globalActiveSemester || "Ganjil 2026/2027").trim()]
  ];

  leftRows.forEach(([label, val], idx) => {
    const y = 50 + idx * 4.8;
    doc.setFont("helvetica", "bold");
    doc.text(label, leftLabelX, y);
    doc.text(":", leftValX - 2.5, y);
    doc.setFont("helvetica", "normal");
    doc.text(fitPdfText(doc, val, leftValMaxW), leftValX, y);
  });

  rightRows.forEach(([label, val], idx) => {
    const y = 50 + idx * 4.8;
    doc.setFont("helvetica", "bold");
    doc.text(label, rightLabelX, y);
    doc.text(":", rightValX - 2.5, y);
    doc.setFont("helvetica", "normal");
    doc.text(fitPdfText(doc, val, rightValMaxW), rightValX, y);
  });

  const activePenilaian = penilaianList.filter((p) => p.dueProcessStatus !== "DIBATALKAN");

  const totalHasanah = activePenilaian
    .filter((p) => p.type === "HASANAH")
    .reduce((sum, p) => sum + p.score, 0);

  const totalSayyiah = activePenilaian
    .filter((p) => p.type === "SAYYIAH")
    .reduce((sum, p) => sum + Math.abs(p.score), 0);

  const maxScore = globalAppSettings.maxScore || 100;
  const baseScore = santri.baseScore || globalAppSettings.defaultBaseScore || 70;
  const currentScore = typeof santri.currentScore === "number" && !isNaN(santri.currentScore) ? santri.currentScore : baseScore;
  const discipline = getSantriDisciplineStatus(currentScore, globalAppSettings);
  const predikatLabel = fitPdfText(doc, discipline.label.toUpperCase(), (contentWidth - 6) / 3 - 4);

  const statBoxY = 73.5;
  const statBoxWidth = (contentWidth - 6) / 3;

  doc.setFillColor(248, 248, 248);
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, statBoxY, statBoxWidth, 19.5, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(60, 60, 60);
  doc.text("SKOR AKHLAK SAAT INI", margin + statBoxWidth / 2, statBoxY + 5.2, { align: "center" });
  doc.setFontSize(11);
  doc.setTextColor(17, 17, 17);
  doc.text(
    `${currentScore.toFixed(3).replace(".", ",")} / ${maxScore.toFixed(3).replace(".", ",")}`,
    margin + statBoxWidth / 2,
    statBoxY + 12,
    { align: "center" }
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.text(`Skor Awal Baku: ${baseScore.toFixed(3).replace(".", ",")}`, margin + statBoxWidth / 2, statBoxY + 16.6, { align: "center" });

  const statBox2X = margin + statBoxWidth + 3;
  doc.setFillColor(248, 248, 248);
  doc.roundedRect(statBox2X, statBoxY, statBoxWidth, 19.5, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(60, 60, 60);
  doc.text("AKUMULASI POIN", statBox2X + statBoxWidth / 2, statBoxY + 5.2, { align: "center" });
  doc.setFontSize(10.5);
  doc.setTextColor(17, 17, 17);
  doc.text(`+${totalHasanah.toFixed(3).replace(".", ",")}`, statBox2X + statBoxWidth / 2 - 12, statBoxY + 12, { align: "center" });
  doc.text(`-${totalSayyiah.toFixed(3).replace(".", ",")}`, statBox2X + statBoxWidth / 2 + 12, statBoxY + 12, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.text(`${activePenilaian.length} Catatan Perilaku`, statBox2X + statBoxWidth / 2, statBoxY + 16.6, { align: "center" });

  const statBox3X = statBox2X + statBoxWidth + 3;
  doc.setFillColor(248, 248, 248);
  doc.roundedRect(statBox3X, statBoxY, statBoxWidth, 19.5, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(60, 60, 60);
  doc.text("PREDIKAT & KEHADIRAN", statBox3X + statBoxWidth / 2, statBoxY + 5.2, { align: "center" });
  doc.setFontSize(8.2);
  doc.setTextColor(17, 17, 17);
  doc.text(predikatLabel, statBox3X + statBoxWidth / 2, statBoxY + 11.8, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  const totalHadir = santri.totalHadir ?? absensiList.filter((a) => a.status === "Hadir").length;
  const totalAlpa = santri.totalAlpa ?? absensiList.filter((a) => a.status === "Alpa").length;
  doc.text(`Hadir: ${totalHadir} Hari | Alpa: ${totalAlpa}`, statBox3X + statBoxWidth / 2, statBoxY + 16.6, { align: "center" });

  const signY = pageHeight - 42;
  const maxBodyY = pageHeight - 16;

  const startContinuationPage = (subtitle: string): number => {
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(17, 17, 17);
    doc.text(subtitle, pageWidth / 2, margin + 2, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(60, 60, 60);
    doc.text(
      `Santri: ${santri.name} (Stambuk: ${santri.nis})  |  Kelas: ${santri.class}  |  ${semester}`,
      pageWidth / 2,
      margin + 7,
      { align: "center" }
    );
    return margin + 13;
  };

  const drawPenilaianHeader = (startY: number): number => {
    doc.setFillColor(24, 24, 27);
    doc.setDrawColor(24, 24, 27);
    doc.rect(margin, startY, contentWidth, 7, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.3);
    doc.setTextColor(255, 255, 255);
    doc.text("NO", margin + 2, startY + 4.7);
    doc.text("TANGGAL", margin + 12, startY + 4.7);
    doc.text("RINCIAN INDIKATOR PERILAKU", margin + 36, startY + 4.7);
    doc.text("KATEGORI", margin + 132, startY + 4.7);
    doc.text("BOBOT", margin + 164, startY + 4.7);
    return startY + 7;
  };

  const drawKeaktifanHeader = (startY: number): number => {
    doc.setFillColor(24, 24, 27);
    doc.setDrawColor(24, 24, 27);
    doc.rect(margin, startY, contentWidth, 6.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(255, 255, 255);
    doc.text("NO", margin + 2, startY + 4.4);
    doc.text("NAMA KEGIATAN", margin + 12, startY + 4.4);
    doc.text("KATEGORI", margin + 86, startY + 4.4);
    doc.text("PERAN & TINGKAT", margin + 122, startY + 4.4);
    doc.text("TANGGAL", margin + 160, startY + 4.4);
    return startY + 6.5;
  };

  let curY = 99;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(17, 17, 17);
  doc.text("RINCIAN CATATAN AKHLAK & KEDISIPLINAN", margin, curY);

  curY = drawPenilaianHeader(curY + 3);

  if (activePenilaian.length === 0) {
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.25);
    doc.rect(margin, curY, contentWidth, 10, "D");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text("Belum ada catatan pelanggaran atau prestasi khusus.", margin + 4, curY + 6.3);
    curY += 12;
  } else {
    activePenilaian.forEach((p, index) => {
      if (curY + 6.2 > maxBodyY) {
        curY = startContinuationPage("RAPOR MENTAL SANTRI (LANJUTAN)");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(17, 17, 17);
        doc.text("RINCIAN CATATAN AKHLAK & KEDISIPLINAN (LANJUTAN)", margin, curY);
        curY = drawPenilaianHeader(curY + 3);
      }

      const isEven = index % 2 === 0;
      doc.setFillColor(isEven ? 255 : 246, isEven ? 255 : 246, isEven ? 255 : 246);
      doc.rect(margin, curY, contentWidth, 6.2, "F");

      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.line(margin, curY + 6.2, pageWidth - margin, curY + 6.2);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(17, 17, 17);

      doc.text(String(index + 1), margin + 2, curY + 4.3);
      const dateStr = p.createdAt ? p.createdAt.split(" ")[0] : "-";
      doc.text(dateStr, margin + 12, curY + 4.3);

      const truncatedText = fitPdfText(doc, p.indicatorText || "-", 92);
      doc.text(truncatedText, margin + 36, curY + 4.3);

      const catStr = fitPdfText(doc, p.category || "Akhlak", 28);
      doc.text(catStr, margin + 132, curY + 4.3);

      const scoreStr = p.type === "HASANAH" ? `+${p.score.toFixed(3).replace(".", ",")}` : `-${Math.abs(p.score).toFixed(3).replace(".", ",")}`;
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 17, 17);
      doc.text(scoreStr, margin + 164, curY + 4.3);

      curY += 6.2;
    });
  }

  curY += 6;
  if (curY + 22 > maxBodyY) {
    curY = startContinuationPage("RAPOR MENTAL SANTRI (LANJUTAN)");
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(17, 17, 17);
  doc.text("KEAKTIFAN & PARTISIPASI KEGIATAN SANTRI", margin, curY);

  curY = drawKeaktifanHeader(curY + 3);

  if (!keaktifanList || keaktifanList.length === 0) {
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.25);
    doc.rect(margin, curY, contentWidth, 10, "D");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text("Belum ada catatan keaktifan kegiatan santri.", margin + 4, curY + 6.3);
    curY += 12;
  } else {
    keaktifanList.forEach((k, index) => {
      if (curY + 5.8 > maxBodyY) {
        curY = startContinuationPage("RAPOR MENTAL SANTRI (LANJUTAN)");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(17, 17, 17);
        doc.text("KEAKTIFAN & PARTISIPASI KEGIATAN SANTRI (LANJUTAN)", margin, curY);
        curY = drawKeaktifanHeader(curY + 3);
      }

      const isEven = index % 2 === 0;
      doc.setFillColor(isEven ? 255 : 246, isEven ? 255 : 246, isEven ? 255 : 246);
      doc.rect(margin, curY, contentWidth, 5.8, "F");
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.line(margin, curY + 5.8, pageWidth - margin, curY + 5.8);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.2);
      doc.setTextColor(17, 17, 17);
      doc.text(String(index + 1), margin + 2, curY + 4);
      doc.text(fitPdfText(doc, k.namaKegiatan || "-", 70), margin + 12, curY + 4);
      doc.text(fitPdfText(doc, k.kategori || "-", 33), margin + 86, curY + 4);
      doc.text(fitPdfText(doc, `${k.peran || "-"} (${k.tingkat || "-"})`, 35), margin + 122, curY + 4);
      doc.text((k.tanggal || "-").substring(0, 10), margin + 160, curY + 4);

      curY += 5.8;
    });
  }

  if (curY > signY - 6) {
    startContinuationPage("PENGESAHAN RAPOR MENTAL");
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(17, 17, 17);

  doc.text(`Mahato, ${printDate || getTodayWIBLabel()}`, pageWidth - margin - 52, signY);

  const leftSignX = margin + 10;
  const rightSignX = pageWidth - margin - 52;

  const pengasuhanTitle = isPutri ? "Ketua Pengasuhan Santriwati," : "Ketua Pengasuhan Santri,";
  const pimpinanTitle = isPutri ? "Pimpinan Pondok Pesantren Putri," : "Pimpinan Pondok Pesantren,";
  const pengasuhanName = isPutri
    ? globalRaporOfficials.ketuaPengasuhanPutri
    : globalRaporOfficials.ketuaPengasuhanPutra;
  const pimpinanName = isPutri
    ? globalRaporOfficials.pimpinanPonpesPutri || "Ust. H. Ahmad Syukri, Lc."
    : globalRaporOfficials.pimpinanPonpesPutra || "Ust. H. Ahmad Syukri, Lc.";

  doc.text(pengasuhanTitle, leftSignX, signY + 5);
  doc.text(pimpinanTitle, rightSignX, signY + 5);

  doc.setFont("helvetica", "bold");
  doc.text(
    pengasuhanName ? `( ${pengasuhanName} )` : "( .................................................... )",
    leftSignX,
    signY + 26
  );
  doc.text(`( ${pimpinanName} )`, rightSignX, signY + 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.text(isPutri ? "Pengasuhan Putri (BK)" : "Pengasuhan Putra (BK)", leftSignX, signY + 30);
  doc.text("Pesantren Modern Raudhatussalam", rightSignX, signY + 30);

  const santriNilai = globalNilaiMateriList.filter((n) => n.santriId === santri.id);
  if (santriNilai.length > 0) {
    doc.addPage();
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    let nY = margin;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 17, 17);
    doc.text("LAMPIRAN NILAI MATERI KEPESANTRENAN", pageWidth / 2, nY + 4, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    doc.text(
      `Santri: ${santri.name} (Stambuk: ${santri.nis})  |  Kelas: ${santri.class}  |  ${semester}`,
      pageWidth / 2,
      nY + 9.5,
      { align: "center" }
    );
    nY += 14;

    const drawNilaiHeader = (startY: number): number => {
      doc.setFillColor(24, 24, 27);
      doc.rect(margin, startY, contentWidth, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.4);
      doc.setTextColor(255, 255, 255);
      doc.text("NO", margin + 2, startY + 4.7);
      doc.text("MATERI", margin + 12, startY + 4.7);
      doc.text("SUB MATERI", margin + 44, startY + 4.7);
      doc.text("NILAI", margin + 112, startY + 4.7);
      doc.text("PREDIKAT", margin + 128, startY + 4.7);
      doc.text("CATATAN", margin + 156, startY + 4.7);
      return startY + 7;
    };

    nY = drawNilaiHeader(nY);

    let rowIdx = 0;
    let sumNilai = 0;
    santriNilai.forEach((item) => {
      if (nY + 6.2 > maxBodyY) {
        nY = startContinuationPage("LAMPIRAN NILAI MATERI KEPESANTRENAN (LANJUTAN)");
        nY = drawNilaiHeader(nY);
      }
      const isEven = rowIdx % 2 === 0;
      doc.setFillColor(isEven ? 255 : 246, isEven ? 255 : 246, isEven ? 255 : 246);
      doc.rect(margin, nY, contentWidth, 6.2, "F");
      doc.setDrawColor(190, 190, 190);
      doc.setLineWidth(0.2);
      doc.line(margin, nY + 6.2, pageWidth - margin, nY + 6.2);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(17, 17, 17);
      doc.text(String(rowIdx + 1), margin + 2, nY + 4.3);
      doc.setFont("helvetica", "bold");
      doc.text(fitPdfText(doc, item.materi || "-", 29), margin + 12, nY + 4.3);
      doc.setFont("helvetica", "normal");
      doc.text(fitPdfText(doc, item.subMateri || "-", 65), margin + 44, nY + 4.3);
      doc.setFont("helvetica", "bold");
      doc.text(String(Number(item.nilai || 0).toFixed(1).replace(/\.0$/, "")), margin + 112, nY + 4.3);
      doc.setFont("helvetica", "normal");
      doc.text(fitPdfText(doc, item.predikat || "-", 26), margin + 128, nY + 4.3);
      doc.text(fitPdfText(doc, item.catatan || "-", 28), margin + 156, nY + 4.3);

      sumNilai += Number(item.nilai || 0);
      rowIdx++;
      nY += 6.2;
    });

    if (rowIdx > 0) {
      if (nY + 8 > maxBodyY) {
        nY = startContinuationPage("LAMPIRAN NILAI MATERI KEPESANTRENAN (LANJUTAN)");
      }
      const avg = sumNilai / rowIdx;
      doc.setFillColor(240, 244, 242);
      doc.rect(margin, nY, contentWidth, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(17, 17, 17);
      doc.text(`Rata-rata Nilai Materi (${rowIdx} Sub Materi): ${avg.toFixed(1)}`, margin + 4, nY + 4.8);
      nY += 8;
    }

    if (nY > signY - 6) {
      startContinuationPage("PENGESAHAN LAMPIRAN NILAI MATERI");
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Mahato, ${printDate || getTodayWIBLabel()}`, rightSignX, signY);
    doc.text(pengasuhanTitle, leftSignX, signY + 5);
    doc.text(pimpinanTitle, rightSignX, signY + 5);
    doc.setFont("helvetica", "bold");
    doc.text(
      pengasuhanName ? `( ${pengasuhanName} )` : "( .................................................... )",
      leftSignX,
      signY + 26
    );
    doc.text(`( ${pimpinanName} )`, rightSignX, signY + 26);
  }

  appendKmiRaporPage(
    doc,
    santri,
    globalKmiAbsensi,
    globalKmiPenilaian,
    globalKmiHolidays,
    globalAppSettings
  );
}

function showPdfOverlay(blobUrl: string, fileName: string): void {
  if (typeof document === "undefined") return;
  const existing = document.getElementById("mizan-pdf-preview-overlay");
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
  const overlay = document.createElement("div");
  overlay.id = "mizan-pdf-preview-overlay";
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.75);display:flex;flex-direction:column;padding:16px;";

  const bar = document.createElement("div");
  bar.style.cssText =
    "display:flex;align-items:center;justify-content:space-between;background:#1B4D3E;color:#fff;padding:10px 16px;border-radius:12px 12px 0 0;font-family:sans-serif;font-size:13px;font-weight:700;";
  const titleEl = document.createElement("span");
  titleEl.textContent = "Pratinjau Rapor PDF";

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex;gap:8px;align-items:center;";

  const dlLink = document.createElement("a");
  dlLink.href = blobUrl;
  dlLink.download = fileName;
  dlLink.textContent = "Unduh PDF";
  dlLink.style.cssText =
    "background:#fff;color:#1B4D3E;padding:6px 12px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:700;";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Tutup";
  closeBtn.style.cssText =
    "background:#ef4444;color:#fff;border:none;padding:6px 12px;border-radius:8px;cursor:pointer;font-size:12px;font-weight:700;";
  closeBtn.onclick = () => {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    URL.revokeObjectURL(blobUrl);
  };

  actions.appendChild(dlLink);
  actions.appendChild(closeBtn);
  bar.appendChild(titleEl);
  bar.appendChild(actions);

  const iframe = document.createElement("iframe");
  iframe.src = blobUrl;
  iframe.style.cssText =
    "flex:1;width:100%;border:none;background:#fff;border-radius:0 0 12px 12px;";

  overlay.appendChild(bar);
  overlay.appendChild(iframe);
  document.body.appendChild(overlay);
}

export async function previewSantriPdf(
  santri: Santri,
  penilaianList: PenilaianRecord[] = [],
  absensiList: AbsensiRecord[] = [],
  printDate = getTodayWIBLabel(),
  keaktifanList: KeaktifanRecord[] = [],
  semester = globalActiveSemester
): Promise<void> {
  if (typeof window === "undefined") return;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const resolvedAvatar = await resolveAvatarDataUrl(santri.avatarUrl, santri.avatar);
  renderSantriReportPage(doc, santri, penilaianList, absensiList, printDate, keaktifanList, resolvedAvatar, semester);

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const safeName = santri.name.replace(/[^a-zA-Z0-9]/g, "_");
  const previewWin = window.open(blobUrl, "_blank");
  if (!previewWin) {
    showPdfOverlay(blobUrl, `Rapor_Akhlak_${safeName}_${santri.nis}.pdf`);
  } else {
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 60000);
  }
}

export async function previewClassBulkPdf(
  santriList: Santri[],
  allPenilaian: PenilaianRecord[] = [],
  allAbsensi: AbsensiRecord[] = [],
  printDate = getTodayWIBLabel(),
  allKeaktifan: KeaktifanRecord[] = [],
  semester = globalActiveSemester
): Promise<void> {
  if (!santriList || santriList.length === 0 || typeof window === "undefined") return;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  for (let i = 0; i < santriList.length; i++) {
    const s = santriList[i];
    if (i > 0) {
      doc.addPage();
    }
    const sPenilaian = allPenilaian.filter((p) => p.santriId === s.id);
    const sAbsensi = allAbsensi.filter((a) => a.santriId === s.id);
    const sKeaktifan = allKeaktifan.filter((k) => k.santriId === s.id);
    const resolvedAvatar = await resolveAvatarDataUrl(s.avatarUrl, s.avatar);
    renderSantriReportPage(doc, s, sPenilaian, sAbsensi, printDate, sKeaktifan, resolvedAvatar, semester);
  }

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const previewWin = window.open(blobUrl, "_blank");
  if (!previewWin) {
    showPdfOverlay(blobUrl, `Rapor_Lengkap_Kelas_${santriList[0]?.class || "MIZAN"}.pdf`);
  } else {
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 60000);
  }
}

export async function generateSantriPdf(
  santri: Santri,
  penilaianList: PenilaianRecord[] = [],
  absensiList: AbsensiRecord[] = [],
  printDate = getTodayWIBLabel(),
  keaktifanList: KeaktifanRecord[] = [],
  semester = globalActiveSemester
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const resolvedAvatar = await resolveAvatarDataUrl(santri.avatarUrl, santri.avatar);
  renderSantriReportPage(doc, santri, penilaianList, absensiList, printDate, keaktifanList, resolvedAvatar, semester);

  const safeName = (santri.name || "Santri").replace(/[^a-zA-Z0-9]/g, "_");
  const safeNis = santri.nis || "000";
  const filename = `Rapor_Akhlak_${safeName}_${safeNis}.pdf`;

  if (typeof window === "undefined") {
    return;
  }

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isIOS) {
    window.open(blobUrl, "_blank");
  }

  setTimeout(() => {
    if (anchor.parentNode) {
      document.body.removeChild(anchor);
    }
    URL.revokeObjectURL(blobUrl);
  }, 4000);
}

export async function generateClassBulkPdf(
  className: string,
  santriList: Santri[],
  allPenilaian: PenilaianRecord[] = [],
  allAbsensi: AbsensiRecord[] = [],
  printDate = getTodayWIBLabel(),
  allKeaktifan: KeaktifanRecord[] = [],
  semester = globalActiveSemester
): Promise<void> {
  if (!santriList || santriList.length === 0) return;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  for (let i = 0; i < santriList.length; i++) {
    const s = santriList[i];
    if (i > 0) {
      doc.addPage();
    }
    const sPenilaian = allPenilaian.filter((p) => p.santriId === s.id);
    const sAbsensi = allAbsensi.filter((a) => a.santriId === s.id);
    const sKeaktifan = allKeaktifan.filter((k) => k.santriId === s.id);
    const resolvedAvatar = await resolveAvatarDataUrl(s.avatarUrl, s.avatar);
    renderSantriReportPage(doc, s, sPenilaian, sAbsensi, printDate, sKeaktifan, resolvedAvatar, semester);
  }

  const cleanClassName = className.replace(/[^a-zA-Z0-9]/g, "_");
  const filename = `Rapor_Lengkap_Kelas_${cleanClassName}_MIZAN.pdf`;

  if (typeof window === "undefined") {
    return;
  }

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isIOS) {
    window.open(blobUrl, "_blank");
  }

  setTimeout(() => {
    if (anchor.parentNode) {
      document.body.removeChild(anchor);
    }
    URL.revokeObjectURL(blobUrl);
  }, 4000);
}

export async function generateNotaPoinPdf(
  santri: Santri,
  record: PenilaianRecord,
  staffName = "Staf Pengasuhan"
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  try {
    doc.addImage(KOP_SURAT_BASE64, "JPEG", margin, 4.5, contentWidth, 28.6);
  } catch {
    void 0;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(23, 32, 51);
  doc.text("BERITA ACARA & NOTA PENGESAHAN POIN PERILAKU SANTRI", pageWidth / 2, 37, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Asas Validasi & Hak Sanggah (Due Process) Kedisiplinan Pondok", pageWidth / 2, 41, { align: "center" });

  doc.setFillColor(250, 247, 238);
  doc.setDrawColor(226, 235, 244);
  doc.roundedRect(margin, 46, contentWidth, 32, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(27, 77, 62);
  doc.text("I. IDENTITAS SANTRI", margin + 4, 52);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(23, 32, 51);

  doc.text(`Nama Lengkap   : ${santri.name}`, margin + 4, 58);
  doc.text(`Nomor Induk/NIS : ${santri.nis}`, margin + 4, 63);
  doc.text(`Kelas / Gender  : Kelas ${santri.class} (${santri.gender})`, margin + 4, 68);
  doc.text(`Wali Santri     : ${santri.waliName || "-"} (${santri.waliPhone || "-"})`, margin + 4, 73);

  const rightColX = margin + 105;
  doc.text(`Saldo Poin Saat Ini : ${santri.currentScore.toFixed(3)} Poin`, rightColX, 58);
  doc.text(`Status Disiplin     : ${santri.status}`, rightColX, 63);
  doc.text(`Kamar / Asrama      : ${santri.asrama || (santri.gender === "Putri" ? "Khadijah" : "Salman")}`, rightColX, 68);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, 82, contentWidth, 68, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(27, 77, 62);
  doc.text("II. RINCIAN KEJADIAN & PENGURANGAN / PENAMBAHAN POIN", margin + 4, 88);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(23, 32, 51);

  const isHasanah = record.type === "HASANAH";
  const deltaText = (record.score > 0 ? "+" : "") + record.score.toFixed(3) + " Poin";

  doc.text(`Jenis Perkara    : ${isHasanah ? "Hasanah (Prestasi / Pemulihan Poin)" : "Sayyi'ah (Pelanggaran Disiplin)"}`, margin + 4, 95);
  doc.text(`Kategori Utama   : ${record.category}`, margin + 4, 101);
  doc.text(`Unsur / Butir    : ${record.unsurName}`, margin + 4, 107);
  doc.text(`Indikator Kasus  : ${record.indicatorText}`, margin + 4, 113);
  doc.text(`Dampak Skor Poin : ${deltaText} (${record.tingkat || "Sedang"})`, margin + 4, 119);

  const incDate = record.incidentDate || record.dateKey || record.date || "-";
  const incTime = record.incidentTime || "10:00 WIB";
  const loc = record.location || "Lingkungan Pondok";
  const witness = record.witnessName || "Staf Pengasuhan / Musyrif";

  doc.text(`Waktu Kejadian   : ${incDate} pukul ${incTime}`, margin + 4, 125);
  doc.text(`Tempat / Saksi   : ${loc} | Saksi: ${witness}`, margin + 4, 131);
  doc.text(`Catatan Pembina  : ${record.notes || "Tidak ada catatan tambahan"}`, margin + 4, 137);
  doc.text(`Waktu Pelaporan  : Dicatat dalam batas waktu baku < 2x24 Jam (${record.createdAt})`, margin + 4, 143);

  doc.setFillColor(254, 252, 232);
  doc.setDrawColor(254, 240, 138);
  doc.roundedRect(margin, 154, contentWidth, 26, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(133, 77, 14);
  doc.text("III. KETENTUAN HAK SANGGAH & PENANDATANGANAN BERITA ACARA", margin + 4, 160);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(113, 63, 18);
  doc.text("1. Pembina telah mengkonfirmasi langsung kejadian perkara kepada santri bersangkutan sebelum pengesahan.", margin + 4, 165);
  doc.text("2. Santri memiliki hak sanggah dalam waktu 1x24 jam sejak nota ini diterbitkan apabila merasa terdapat kekeliruan.", margin + 4, 170);
  doc.text("3. Nota yang ditandatangani sah mengikat sebagai buku kendali adab dan perilaku perorangan santri.", margin + 4, 175);

  const signY = 196;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(23, 32, 51);

  doc.text(`Mahato, ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}`, pageWidth - margin - 50, signY);

  const col1 = margin + 10;
  const col2 = pageWidth / 2 - 20;
  const col3 = pageWidth - margin - 55;

  doc.text("Santri Yang Bersangkutan,", col1, signY + 6);
  doc.text("Petugas / Guru Pelapor,", col2, signY + 6);
  doc.text("Kepala Bagian Pengasuhan,", col3, signY + 6);

  doc.setFont("helvetica", "bold");
  doc.text(`( ${santri.name} )`, col1, signY + 28);
  doc.text(`( ${record.guruName || staffName} )`, col2, signY + 28);
  doc.text("( Ust. H. Ahmad Syukri, Lc. )", col3, signY + 28);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`NIS. ${santri.nis}`, col1, signY + 32);
  doc.text("Pencatat Laporan", col2, signY + 32);
  doc.text("Pengasuhan Santri Raudhatussalam", col3, signY + 32);

  const filename = `Nota_Poin_${(santri.name || "Santri").replace(/[^a-zA-Z0-9]/g, "_")}_${record.id}.pdf`;

  if (typeof window === "undefined") return;

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    if (anchor.parentNode) document.body.removeChild(anchor);
    URL.revokeObjectURL(blobUrl);
  }, 4000);
}

export async function generateSuratPeringatanPdf(
  santri: Santri,
  spLevel: "SP 1" | "SP 2" | "SP 3" | "Pengembalian",
  staffName = "Bagian Pengasuhan Santri"
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  try {
    doc.addImage(KOP_SURAT_BASE64, "JPEG", margin, 4.5, contentWidth, 28);
  } catch {
    void 0;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(23, 32, 51);

  const todayStr = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const docCode = spLevel.replace(/\s+/g, "");
  const yearNow = new Date().getFullYear();

  doc.text(`Nomor     : RDS/PENGASUHAN/${docCode}/026/${yearNow}`, margin, 37);
  doc.text(`Lampiran  : 1 (Satu) Berkas Berita Acara & Perjanjian`, margin, 42);
  doc.text(`Perihal   : ${spLevel === "Pengembalian" ? "SURAT KEPUTUSAN PENGEMBALIAN SANTRI" : `SURAT PERINGATAN RESMI (${spLevel})`}`, margin, 47);
  doc.text(`Mahato, ${todayStr}`, pageWidth - margin - 45, 37);

  doc.setFont("helvetica", "bold");
  doc.text("Kepada Yth.", margin, 54);
  doc.text(`Bapak/Ibu Orang Tua / Wali dari: ${santri.name}`, margin, 59);
  doc.setFont("helvetica", "normal");
  doc.text("Di Tempat", margin, 64);

  doc.setFont("helvetica", "italic");
  doc.text("Assalamu'alaikum Warahmatullahi Wabarakatuh,", margin, 73);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    "Dengan hormat, berdasarkan Buku Catatan Penilaian Sikap dan Perilaku Perorangan Santri Pesantren Modern " +
    "Raudhatussalam Mahato, bersama ini kami sampaikan evaluasi kedisiplinan dan poin adab putra/putri Bapak/Ibu sebagai berikut:",
    margin,
    80,
    { maxWidth: contentWidth, lineHeightFactor: 1.4 }
  );

  doc.setFillColor(250, 247, 238);
  doc.setDrawColor(226, 235, 244);
  doc.roundedRect(margin, 92, contentWidth, 28, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(27, 77, 62);
  doc.text(`Nama Santri         : ${santri.name}`, margin + 4, 98);
  doc.text(`Nomor Induk / NIS   : ${santri.nis}`, margin + 4, 104);
  doc.text(`Kelas / Kategori    : Kelas ${santri.class} (${santri.gender})`, margin + 4, 110);
  doc.text(`Akumulasi Skor Poin : ${santri.currentScore.toFixed(3)} Poin (Status: ${spLevel})`, margin + 4, 116);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(23, 32, 51);
  doc.text("TINDAKAN DISIPLIN DAN TINDAK LANJUT RESMI PONDOK:", margin, 127);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  let tindakanDesc = "";
  if (spLevel === "SP 1") {
    tindakanDesc =
      "Santri berada pada ambang batas poin 46 - 60. Staf Pengasuhan telah melakukan pemanggilan santri, penulisan " +
      "surat pengakuan kesalahan, serta penandatanganan surat perjanjian kedisiplinan. Orang tua/wali diwajibkan memberikan " +
      "bimbingan dan nasihat intensif agar ananda tidak mengulangi pelanggaran yang sama.";
  } else if (spLevel === "SP 2") {
    tindakanDesc =
      "Santri berada pada ambang batas poin 31 - 45. Berdasarkan ketentuan baku, Orang Tua / Wali Santri DIHARUSKAN HADIR " +
      "ke Pondok Pesantren untuk memenuhi panggilan musyawarah dengan Pimpinan & Staf Pengasuhan, serta ananda dijatuhi " +
      "hukuman edukatif penugasan khidmat dan kebersihan khusus selama 3 (tiga) hari berturut-turut.";
  } else if (spLevel === "SP 3") {
    tindakanDesc =
      "SURAT PERINGATAN TERAKHIR (SP 3). Santri berada pada ambang kritis 16 - 30 poin. Santri dijatuhi sanksi disiplin fisik edukatif " +
      "(potong botak untuk santri putra / pemakaian khimar khusus untuk santriwati putri), kewajiban setoran hafalan Surah Yasin, " +
      "Al-Waqi'ah, dan Ar-Rahman, serta penandatanganan Surat Perjanjian Bermaterai bahwa 1 pelanggaran sedang/berat berikutnya " +
      "akan mengakibatkan PEMULANGAN PERMANEN.";
  } else {
    tindakanDesc =
      "KEPUTUSAN PENGEMBALIAN SANTRI (0 - 15 Poin). Berdasarkan akumulasi pelanggaran yang telah mencapai batas pengembalian, " +
      "Pimpinan Pondok Pesantren Modern Raudhatussalam Mahato memutuskan dengan berat hati mengembalikan ananda secara resmi " +
      "kepada orang tua/wali santri (dikeluarkan dari pesantren) terhitung sejak tanggal surat keputusan ini.";
  }

  doc.text(tindakanDesc, margin, 133, { maxWidth: contentWidth, lineHeightFactor: 1.4 });

  doc.setFont("helvetica", "italic");
  doc.text(
    "Demikian surat ini kami sampaikan demi tegaknya adab, akhlak karimah, dan ketertiban bersama di lingkungan pondok. " +
    "Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.",
    margin,
    168,
    { maxWidth: contentWidth, lineHeightFactor: 1.4 }
  );

  doc.setFont("helvetica", "italic");
  doc.text("Wassalamu'alaikum Warahmatullahi Wabarakatuh.", margin, 184);

  const signY = 196;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(23, 32, 51);

  doc.text("Orang Tua / Wali Santri,", margin + 10, signY);
  doc.text("Kepala Bagian Pengasuhan,", pageWidth / 2 - 20, signY);
  doc.text("Pimpinan Pesantren,", pageWidth - margin - 50, signY);

  doc.setFont("helvetica", "bold");
  doc.text(`( ${santri.waliName || "...................................."} )`, margin + 10, signY + 28);
  doc.text(`( ${staffName} )`, pageWidth / 2 - 20, signY + 28);
  doc.text("( Ust. H. Ahmad Syukri, Lc. )", pageWidth - margin - 50, signY + 28);

  const filename = `${docCode}_${(santri.name || "Santri").replace(/[^a-zA-Z0-9]/g, "_")}_${santri.nis}.pdf`;

  if (typeof window === "undefined") return;

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    if (anchor.parentNode) document.body.removeChild(anchor);
    URL.revokeObjectURL(blobUrl);
  }, 4000);
}
