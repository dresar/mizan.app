import * as XLSX from "xlsx";
import type { AnalyticsEwsResponse } from "./analytics-types";
import { formatScore } from "./mock-data";
import { getWIBDate } from "./date-utils";

export function exportAnalyticsEwsExcel(data: AnalyticsEwsResponse, label = "Semua"): void {
  const ewsRows = data.ewsList.map((item, idx) => ({
    No: idx + 1,
    "Level Risiko": item.riskLevel,
    "Skor Risiko (0-100)": item.riskScore,
    NIS: item.nis,
    "Nama Santri": item.name,
    Kelas: item.class,
    Unit: item.gender,
    Asrama: item.asrama || "-",
    "Skor Akhlak": formatScore(item.currentScore),
    "Status Akhlak": item.status,
    "Jarak ke Ambang Berikut": `${formatScore(item.distanceToThreshold)} (${item.nextThresholdLabel})`,
    "Perubahan Skor Periode": formatScore(item.scoreDeltaPeriod),
    "Sayyi'ah Periode": item.recentSayyiahCount,
    "Hasanah Periode": item.recentHasanahCount,
    "Hadir Sholat (%)": `${item.sholatPct.toFixed(1)}%`,
    "Alpa Sholat": item.recentAlpaSholat,
    "Skor KMI": formatScore(item.kmiScore),
    "Hadir KBM KMI (%)": `${item.kmiAttendancePct.toFixed(1)}%`,
    "Alpa KMI (JP)": item.kmiAlpaJp,
    "Peringatan Ujian": item.examWarning ? "YA" : "TIDAK",
    "Mapel Kritis": item.criticalMapelNames.length > 0 ? item.criticalMapelNames.join(", ") : "-",
    "Pemicu EWS": item.triggers.map((t) => t.label).join("; ") || "-",
    Rekomendasi: item.recommendations.join(" | ") || "-"
  }));

  const trendRows = data.dailyTrends.map((d) => ({
    Tanggal: d.date,
    "Sholat Hadir": d.sholatHadir,
    "Sholat Alpa": d.sholatAlpa,
    "Total Sesi Sholat": d.sholatTotal,
    "Kehadiran Sholat (%)": `${d.sholatPct.toFixed(1)}%`,
    "Jumlah Hasanah": d.hasanahCount,
    "Jumlah Sayyi'ah": d.sayyiahCount,
    "Net Dampak Skor": formatScore(d.netScoreDelta),
    "KMI Hadir": d.kmiHadir,
    "KMI Alpa": d.kmiAlpa,
    "Total Sesi KMI": d.kmiTotal,
    "Kehadiran KMI (%)": `${d.kmiPct.toFixed(1)}%`,
    "Kunjungan Poskestren": d.kesehatanCount
  }));

  const classRows = data.classAnalytics.map((c) => ({
    Kelas: c.className,
    Unit: c.gender,
    "Jumlah Santri": c.santriCount,
    "Rata Skor Akhlak": formatScore(c.avgAkhlakScore),
    "Rata Skor KMI": formatScore(c.avgKmiScore),
    "Kehadiran Sholat (%)": `${c.sholatPct.toFixed(1)}%`,
    "Kehadiran KMI (%)": `${c.kmiPct.toFixed(1)}%`,
    Hasanah: c.hasanahCount,
    "Sayyi'ah": c.sayyiahCount,
    "EWS Kritis": c.criticalCount,
    "EWS Tinggi": c.highRiskCount,
    "EWS Waspada": c.watchCount,
    "Risiko Ujian KMI": c.examRiskCount
  }));

  const prayerRows = data.prayerBreakdown.map((p) => ({
    "Waktu Sholat": p.waktuSholat,
    Hadir: p.hadir,
    Alpa: p.alpa,
    "Izin / Sakit": p.izinSakit,
    "Total Catatan": p.total,
    "Kepatuhan (%)": `${p.pct.toFixed(1)}%`
  }));

  const violRows = data.topViolationCategories.map((v, idx) => ({
    Peringkat: idx + 1,
    "Kategori / Unsur": v.category,
    "Jumlah Kasus": v.count,
    "Total Dampak Skor": formatScore(v.totalImpact)
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ewsRows), "EWS Prioritas");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(trendRows), "Tren Harian");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(classRows), "Perbandingan Kelas");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(prayerRows), "Kepatuhan Sholat");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(violRows), "Top Pelanggaran");

  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  XLSX.writeFile(wb, `MIZAN_Analitik_EWS_${safeLabel}_${data.summary.days}Hari_${getWIBDate()}.xlsx`);
}
