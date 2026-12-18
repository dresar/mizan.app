import type { AppSettings, KesehatanRecord, PerizinanRecord, Santri } from "./mock-data";
import type {
  KmiAbsensiRecord,
  KmiAbsensiStatus,
  KmiAcademicStatusInfo,
  KmiAttendanceGrade,
  KmiComputedStats,
  KmiExternalHint,
  KmiHolidayRecord,
  KmiJadwalRecord,
  KmiMapelAttendanceStat,
  KmiMapelRecord,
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

export function getKmiWeekday(dateStr: string): number {
  const clean = (dateStr || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return -1;
  const [y, m, d] = clean.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function matchesKmiGender(scope: string | undefined, gender: string): boolean {
  if (!scope || scope === "Semua") return true;
  if (!gender) return true;
  return scope.toLowerCase() === gender.toLowerCase();
}

export function findKmiHoliday(
  dateStr: string,
  gender: string,
  holidays: KmiHolidayRecord[]
): KmiHolidayRecord | undefined {
  return holidays.find((h) => h.date === dateStr && matchesKmiGender(h.scope, gender));
}

export function getKmiSessionsForDate(
  dateStr: string,
  gender: string,
  holidays: KmiHolidayRecord[],
  jadwal: KmiJadwalRecord[],
  classFilter = ""
): KmiJadwalRecord[] {
  if (findKmiHoliday(dateStr, gender, holidays)) return [];
  const wd = getKmiWeekday(dateStr);
  if (wd < 0) return [];
  return jadwal
    .filter((j) => {
      if (!j.isActive) return false;
      if (j.dayOfWeek !== wd) return false;
      if (!matchesKmiGender(j.gender, gender)) return false;
      if (classFilter && j.class && j.class.toLowerCase() !== classFilter.toLowerCase()) return false;
      return true;
    })
    .slice()
    .sort((a, b) => a.jpSlot - b.jpSlot || a.class.localeCompare(b.class));
}

export function getKmiExpectedJp(
  dateStr: string,
  gender: string,
  holidays: KmiHolidayRecord[],
  jadwal: KmiJadwalRecord[] = [],
  classFilter = ""
): number {
  const sessions = getKmiSessionsForDate(dateStr, gender, holidays, jadwal, classFilter);
  return new Set(sessions.map((s) => s.jpSlot)).size;
}

export function getKmiDayLabel(
  dateStr: string,
  gender: string,
  holidays: KmiHolidayRecord[],
  jadwal: KmiJadwalRecord[] = [],
  classFilter = ""
): { dayName: string; expectedJp: number; holidayNote?: string; sessions: KmiJadwalRecord[] } {
  const clean = (dateStr || "").trim();
  const names = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const wd = getKmiWeekday(clean);
  const dayName = wd >= 0 ? names[wd] || "Hari Sekolah" : "Hari Sekolah";
  const hol = findKmiHoliday(clean, gender, holidays);
  const sessions = getKmiSessionsForDate(clean, gender, holidays, jadwal, classFilter);
  const expectedJp = new Set(sessions.map((s) => s.jpSlot)).size;
  return {
    dayName,
    expectedJp,
    holidayNote: hol ? hol.keterangan : expectedJp === 0 ? "Tidak ada jadwal KBM" : undefined,
    sessions,
  };
}

export function getKmiAttendanceGrade(
  pct: number,
  settings?: AppSettings,
  hasSessions = true
): Pick<KmiMapelAttendanceStat, "grade" | "label" | "textClass" | "bg" | "border"> {
  if (!hasSessions) {
    return {
      grade: "AMAN" as KmiAttendanceGrade,
      label: "Belum Ada Sesi",
      textClass: "text-slate-600 dark:text-slate-300",
      bg: "bg-slate-50 dark:bg-slate-800/60",
      border: "border-slate-200 dark:border-slate-700",
    };
  }
  const safePct = settings?.kmiSafeAttendancePct ?? 80;
  const minPct = settings?.kmiMinAttendancePct ?? 75;
  if (pct > safePct) {
    return {
      grade: "AMAN",
      label: "Aman",
      textClass: "text-emerald-700 dark:text-emerald-300",
      bg: "bg-emerald-50 dark:bg-emerald-950/50",
      border: "border-emerald-200 dark:border-emerald-800/60",
    };
  }
  if (pct >= minPct) {
    return {
      grade: "PERINGATAN",
      label: "Mendekati Batas",
      textClass: "text-amber-700 dark:text-amber-300",
      bg: "bg-amber-50 dark:bg-amber-950/50",
      border: "border-amber-200 dark:border-amber-800/60",
    };
  }
  return {
    grade: "KRITIS",
    label: "Kritis",
    textClass: "text-rose-700 dark:text-rose-300",
    bg: "bg-rose-50 dark:bg-rose-950/50",
    border: "border-rose-200 dark:border-rose-800/60",
  };
}

export function calculateKmiMapelStats(
  santriId: string,
  absensiList: KmiAbsensiRecord[],
  mapelList: KmiMapelRecord[] = [],
  settings?: AppSettings,
  santriGender = "",
  santriClass = ""
): KmiMapelAttendanceStat[] {
  const level = santriClass.match(/^\d+/)?.[0] || "";
  const map = new Map<
    string,
    {
      mapelId: string;
      mapelName: string;
      kelompok?: string;
      totalSessions: number;
      hadir: number;
      terlambat: number;
      izin: number;
      sakit: number;
      alpa: number;
    }
  >();

  for (const m of mapelList) {
    if (!m.isActive) continue;
    if (santriGender && m.gender && m.gender !== "Semua" && m.gender !== santriGender) continue;
    if (level && m.tingkat && m.tingkat !== "Semua" && m.tingkat !== level) continue;
    map.set(m.id, {
      mapelId: m.id,
      mapelName: m.name,
      kelompok: m.kelompok,
      totalSessions: 0,
      hadir: 0,
      terlambat: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
    });
  }

  for (const r of absensiList) {
    if (r.santriId !== santriId) continue;
    const key = r.mapelId || `name:${r.mapelName || "Tanpa Mapel"}`;
    let entry = map.get(key);
    if (!entry) {
      const master = mapelList.find((m) => m.id === r.mapelId);
      entry = {
        mapelId: r.mapelId || "",
        mapelName: r.mapelName || master?.name || "Tanpa Mapel",
        kelompok: master?.kelompok,
        totalSessions: 0,
        hadir: 0,
        terlambat: 0,
        izin: 0,
        sakit: 0,
        alpa: 0,
      };
      map.set(key, entry);
    }
    entry.totalSessions++;
    if (r.status === "Hadir") entry.hadir++;
    else if (r.status === "Terlambat") entry.terlambat++;
    else if (r.status === "Izin") entry.izin++;
    else if (r.status === "Sakit") entry.sakit++;
    else if (r.status === "Alpa") entry.alpa++;
  }

  return Array.from(map.values())
    .map((e) => {
      const attendancePct =
        e.totalSessions > 0 ? Math.round((e.hadir / e.totalSessions) * 10000) / 100 : 100;
      const gradeInfo = getKmiAttendanceGrade(attendancePct, settings, e.totalSessions > 0);
      return {
        ...e,
        attendancePct,
        ...gradeInfo,
      };
    })
    .sort((a, b) => {
      const aEmpty = a.totalSessions === 0 ? 1 : 0;
      const bEmpty = b.totalSessions === 0 ? 1 : 0;
      if (aEmpty !== bEmpty) return aEmpty - bEmpty;
      return a.mapelName.localeCompare(b.mapelName);
    });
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
  settings?: AppSettings,
  mapelList: KmiMapelRecord[] = []
): KmiComputedStats {
  const mine = absensiList.filter((r) => r.santriId === santri.id);
  let hadirJp = 0;
  let izinJp = 0;
  let sakitJp = 0;
  let alpaJp = 0;
  let terlambatJp = 0;
  let wajibJp = 0;
  let effectiveDays = 0;

  if (mine.length > 0) {
    const byDate = new Map<string, { hadir: number; total: number }>();
    for (const r of mine) {
      wajibJp++;
      if (!byDate.has(r.date)) byDate.set(r.date, { hadir: 0, total: 0 });
      const entry = byDate.get(r.date)!;
      entry.total++;
      if (r.status === "Hadir") {
        hadirJp++;
        entry.hadir++;
      } else if (r.status === "Terlambat") {
        terlambatJp++;
      } else if (r.status === "Izin") {
        izinJp++;
      } else if (r.status === "Sakit") {
        sakitJp++;
      } else if (r.status === "Alpa") {
        alpaJp++;
      }
    }
    for (const counts of byDate.values()) {
      if (counts.total > 0) {
        effectiveDays += Math.round((counts.hadir / counts.total) * 100) / 100;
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
  const baseStatus = getKmiAcademicStatus(kmiScore, hadirJp, alpaJp, wajibJp, settings);
  const perMapel = calculateKmiMapelStats(santri.id, mine, mapelList, settings, santri.gender, santri.class);
  const minPct = settings?.kmiMinAttendancePct ?? 75;
  const mapelWarnings = perMapel
    .filter((m) => m.totalSessions > 0 && m.attendancePct < minPct)
    .map((m) => `${m.mapelName} ${m.attendancePct.toFixed(1)}% (< ${minPct}%)`);
  const reasons: string[] = [];
  if (baseStatus.examWarning && baseStatus.examWarningReason) {
    reasons.push(baseStatus.examWarningReason);
  }
  for (const w of mapelWarnings) reasons.push(w);
  const examWarning = reasons.length > 0;
  const statusInfo: KmiAcademicStatusInfo = {
    ...baseStatus,
    examWarning,
    examWarningReason: reasons.join(" | "),
  };

  return {
    hadirJp,
    izinJp,
    sakitJp,
    alpaJp,
    terlambatJp,
    wajibJp,
    attendancePct,
    effectiveDays: Math.round(effectiveDays * 100) / 100,
    kmiScore,
    statusInfo,
    perMapel,
    mapelWarnings,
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
    case "Terlambat":
      return "bg-orange-50 text-orange-700 border-orange-200";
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
