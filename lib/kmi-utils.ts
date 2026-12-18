import type { AppSettings, KesehatanRecord, PerizinanRecord, Santri } from "./mock-data";
import type {
  KmiAbsensiRecord,
  KmiAbsensiStatus,
  KmiAcademicStatusInfo,
  KmiComputedStats,
  KmiExternalHint,
  KmiHolidayRecord,
} from "./kmi-types";

export function formatKmiScore3(value: number): string {
  const num = Number.isFinite(value) ? value : 70;
  return num.toFixed(3);
}

export function getWibTodayDate(): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export function getKmiExpectedJp(
  dateStr: string,
  gender: string,
  holidays: KmiHolidayRecord[]
): number {
  const clean = (dateStr || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return 6;
  const matchedHoliday = holidays.find(
    (h) =>
      h.date === clean &&
      (!h.scope || h.scope === "Semua" || h.scope.toLowerCase() === (gender || "").toLowerCase())
  );
  if (matchedHoliday) return 0;
  const [y, m, d] = clean.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  if (day === 5) return 0;
  if (day === 4) return 4;
  return 6;
}

export function getKmiDayLabel(
  dateStr: string,
  gender: string,
  holidays: KmiHolidayRecord[]
): { dayName: string; expectedJp: number; holidayNote?: string } {
  const clean = (dateStr || "").trim();
  const names = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  let dayName = "Hari Sekolah";
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dayName = names[dt.getUTCDay()] || dayName;
  }
  const hol = holidays.find(
    (h) =>
      h.date === clean &&
      (!h.scope || h.scope === "Semua" || h.scope.toLowerCase() === (gender || "").toLowerCase())
  );
  const expectedJp = getKmiExpectedJp(clean, gender, holidays);
  return {
    dayName,
    expectedJp,
    holidayNote: hol ? hol.keterangan : expectedJp === 0 ? "Libur Resmi Jumat" : undefined,
  };
}

export function getKmiAcademicStatus(
  kmiScore: number,
  hadirJp: number,
  alpaJp: number,
  wajibJp: number,
  settings?: AppSettings
): KmiAcademicStatusInfo {
  const base = settings?.kmiBaseScore ?? 70;
  const pembinaanMin = settings?.kmiPembinaanMin ?? 55;
  const sp1Min = settings?.kmiSp1Min ?? 40;
  const sp2Min = settings?.kmiSp2Min ?? 25;
  const minPct = settings?.kmiMinAttendancePct ?? 75;
  const maxAlpa = settings?.kmiMaxAlpaJpUjian ?? 12;

  let status = "SP 3 KMI";
  let label = "SP 3 Akademik KMI";
  let color = "#991B1B";
  let textClass = "text-[#991B1B] dark:text-rose-300";
  let bg = "bg-red-50 dark:bg-rose-950/50";
  let border = "border-red-200 dark:border-rose-800/60";

  if (kmiScore >= base) {
    status = "Aman";
    label = "Aman";
    color = "#065F46";
    textClass = "text-[#065F46] dark:text-emerald-300";
    bg = "bg-emerald-50 dark:bg-emerald-950/50";
    border = "border-emerald-200 dark:border-emerald-800/60";
  } else if (kmiScore >= pembinaanMin) {
    status = "Pembinaan KMI";
    label = "Pembinaan KMI";
    color = "#92400E";
    textClass = "text-[#92400E] dark:text-amber-300";
    bg = "bg-amber-50 dark:bg-amber-950/50";
    border = "border-amber-200 dark:border-amber-800/60";
  } else if (kmiScore >= sp1Min) {
    status = "SP 1 KMI";
    label = "SP 1 KMI";
    color = "#C2410C";
    textClass = "text-[#C2410C] dark:text-orange-300";
    bg = "bg-orange-50 dark:bg-orange-950/50";
    border = "border-orange-200 dark:border-orange-800/60";
  } else if (kmiScore >= sp2Min) {
    status = "SP 2 KMI";
    label = "SP 2 KMI";
    color = "#BE123C";
    textClass = "text-[#BE123C] dark:text-rose-300";
    bg = "bg-rose-50 dark:bg-rose-950/50";
    border = "border-rose-200 dark:border-rose-800/60";
  }

  const pct = wajibJp > 0 ? Math.round((hadirJp / wajibJp) * 10000) / 100 : 100;
  const reasons: string[] = [];
  if (wajibJp > 0 && pct < minPct) {
    reasons.push(`Kehadiran ${pct.toFixed(1)}% (< ${minPct}%)`);
  }
  if (maxAlpa > 0 && alpaJp >= maxAlpa) {
    reasons.push(`Alpa ${alpaJp} JP (>= ${maxAlpa} JP)`);
  }

  return {
    status,
    label,
    color,
    textClass,
    bg,
    border,
    examWarning: reasons.length > 0,
    examWarningReason: reasons.join(" | "),
  };
}

export function calculateKmiStatsForSantri(
  santri: Santri,
  absensiList: KmiAbsensiRecord[],
  holidays: KmiHolidayRecord[],
  settings?: AppSettings
): KmiComputedStats {
  const mine = absensiList.filter((r) => r.santriId === santri.id);
  let hadirJp = 0;
  let izinJp = 0;
  let sakitJp = 0;
  let alpaJp = 0;
  let wajibJp = 0;
  let effectiveDays = 0;

  if (mine.length > 0) {
    const byDate = new Map<string, { hadir: number }>();
    for (const r of mine) {
      if (!byDate.has(r.date)) byDate.set(r.date, { hadir: 0 });
      const entry = byDate.get(r.date)!;
      if (r.status === "Hadir") {
        hadirJp++;
        entry.hadir++;
      } else if (r.status === "Izin") {
        izinJp++;
      } else if (r.status === "Sakit") {
        sakitJp++;
      } else if (r.status === "Alpa") {
        alpaJp++;
      }
    }
    for (const [dt, counts] of byDate.entries()) {
      const exp = getKmiExpectedJp(dt, santri.gender, holidays);
      wajibJp += exp;
      if (exp > 0) {
        effectiveDays += Math.round((counts.hadir / exp) * 100) / 100;
      }
    }
  } else {
    hadirJp = santri.kmiHadirJp ?? 0;
    izinJp = santri.kmiIzinJp ?? 0;
    sakitJp = santri.kmiSakitJp ?? 0;
    alpaJp = santri.kmiAlpaJp ?? 0;
    wajibJp = santri.kmiWajibJp ?? 0;
    effectiveDays = wajibJp > 0 ? Math.round((hadirJp / wajibJp) * 100) / 100 : 0;
  }

  const attendancePct = wajibJp > 0 ? Math.round((hadirJp / wajibJp) * 10000) / 100 : 100;
  const kmiScore = santri.kmiScore ?? settings?.kmiBaseScore ?? 70;
  const statusInfo = getKmiAcademicStatus(kmiScore, hadirJp, alpaJp, wajibJp, settings);

  return {
    hadirJp,
    izinJp,
    sakitJp,
    alpaJp,
    wajibJp,
    attendancePct,
    effectiveDays: Math.round(effectiveDays * 100) / 100,
    kmiScore,
    statusInfo,
  };
}

export function getSantriExternalHints(
  santriId: string,
  dateStr: string,
  perizinanList: PerizinanRecord[],
  kesehatanList: KesehatanRecord[]
): KmiExternalHint {
  const activeIzin = perizinanList.find((p) => {
    if (p.santriId !== santriId) return false;
    if (p.status === "DITOLAK" || p.status === "SELESAI") return false;
    if (!dateStr) return true;
    const start = (p.tglKeluar || "").slice(0, 10);
    const end = (p.tglKembali || p.tglKeluar || "").slice(0, 10);
    if (!start) return false;
    return dateStr >= start && dateStr <= (end || start);
  });

  const activeKesehatan = kesehatanList.find((k) => {
    if (k.santriId !== santriId) return false;
    if (k.statusRawat === "Sembuh") return false;
    return true;
  });

  return {
    hasIzinPengasuhan: Boolean(activeIzin),
    izinLabel: activeIzin ? "Info: Izin Pengasuhan" : "",
    izinDetail: activeIzin ? `${activeIzin.jenisIzin} (${activeIzin.tglKeluar} s.d. ${activeIzin.tglKembali})` : "",
    hasPoskestren: Boolean(activeKesehatan),
    kesehatanLabel: activeKesehatan ? "Info: Rawat Poskestren" : "",
    kesehatanDetail: activeKesehatan ? `${activeKesehatan.statusRawat} - ${activeKesehatan.keluhan}` : "",
  };
}

export function getKmiStatusBadgeClass(status?: KmiAbsensiStatus | string): string {
  switch (status) {
    case "Hadir":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Izin":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Sakit":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "Alpa":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-50 text-slate-500 border-slate-200";
  }
}
