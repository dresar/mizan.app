import type {
  AbsensiRecord,
  AppSettings,
  KesehatanRecord,
  PenilaianRecord,
  PerizinanRecord,
  Santri
} from "./mock-data";
import type { KmiAbsensiRecord } from "./kmi-types";
import { getWIBDate } from "./date-utils";

export interface AnalyticsDelta {
  sholatPctDelta: number;
  kmiPctDelta: number;
  sayyiahDelta: number;
  hasanahDelta: number;
}

export interface AnalyticsSummary {
  days: number;
  startDate: string;
  endDate: string;
  totalSantri: number;
  avgAkhlakScore: number;
  avgKmiScore: number;
  sholatAttendancePct: number;
  kmiAttendancePct: number;
  ewsCriticalCount: number;
  ewsHighCount: number;
  ewsWatchCount: number;
  ewsSafeCount: number;
  examRiskCount: number;
  scoreDropAlertCount: number;
  periodHasanahCount: number;
  periodSayyiahCount: number;
  periodAlpaSholat: number;
  periodAlpaKmi: number;
  periodKesehatanCount: number;
  deltaVsPrevPeriod: AnalyticsDelta;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  sholatHadir: number;
  sholatAlpa: number;
  sholatTotal: number;
  sholatPct: number;
  hasanahCount: number;
  sayyiahCount: number;
  netScoreDelta: number;
  kmiHadir: number;
  kmiAlpa: number;
  kmiTotal: number;
  kmiPct: number;
  kesehatanCount: number;
}

export interface ClassAnalyticsRow {
  className: string;
  gender: string;
  santriCount: number;
  avgAkhlakScore: number;
  avgKmiScore: number;
  sholatPct: number;
  kmiPct: number;
  hasanahCount: number;
  sayyiahCount: number;
  criticalCount: number;
  highRiskCount: number;
  watchCount: number;
  examRiskCount: number;
}

export interface PrayerComplianceRow {
  waktuSholat: string;
  hadir: number;
  alpa: number;
  izinSakit: number;
  total: number;
  pct: number;
}

export interface ViolationCategoryStat {
  category: string;
  count: number;
  totalImpact: number;
}

export interface EwsTrigger {
  code: string;
  domain: string;
  label: string;
  severity: "KRITIS" | "TINGGI" | "WASPADA" | string;
  detail: string;
}

export interface EwsSantriItem {
  santriId: string;
  nis: string;
  name: string;
  class: string;
  gender: string;
  asrama: string;
  kamar: string;
  avatar: string;
  avatarUrl: string;
  waliName: string;
  waliPhone: string;
  musyrifName: string;
  currentScore: number;
  status: string;
  kmiScore: number;
  kmiStatus: string;
  riskScore: number;
  riskLevel: "KRITIS" | "TINGGI" | "WASPADA" | "AMAN";
  scoreDeltaPeriod: number;
  recentSayyiahCount: number;
  recentHasanahCount: number;
  recentAlpaSholat: number;
  recentSholatTotal: number;
  sholatPct: number;
  kmiAttendancePct: number;
  kmiAlpaJp: number;
  kmiWajibJp: number;
  examWarning: boolean;
  criticalMapelCount: number;
  criticalMapelNames: string[];
  recentKesehatan: number;
  recentPerizinan: number;
  nextThresholdLabel: string;
  distanceToThreshold: number;
  triggers: EwsTrigger[];
  recommendations: string[];
}

export interface AnalyticsEwsResponse {
  success: boolean;
  generatedAt: string;
  scopeGender: string;
  scopeClass: string;
  summary: AnalyticsSummary;
  dailyTrends: DailyTrendPoint[];
  classAnalytics: ClassAnalyticsRow[];
  prayerBreakdown: PrayerComplianceRow[];
  topViolationCategories: ViolationCategoryStat[];
  ewsList: EwsSantriItem[];
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function addDaysYmd(baseYmd: string, offset: number): string {
  const [y, m, d] = baseYmd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

function shortDateLabel(ymd: string): string {
  const parts = ymd.split("-");
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}`;
}

function extractPenilaianDate(p: PenilaianRecord): string {
  if (p.incidentDate && /^\d{4}-\d{2}-\d{2}/.test(p.incidentDate)) {
    return p.incidentDate.slice(0, 10);
  }
  if (p.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(p.dateKey)) {
    return p.dateKey;
  }
  if (p.createdAt && /^\d{4}-\d{2}-\d{2}/.test(p.createdAt)) {
    return p.createdAt.slice(0, 10);
  }
  return getWIBDate();
}

function computeNextThreshold(score: number): { label: string; dist: number } {
  if (score >= 70) return { label: "Peringatan Lisan (< 70,000)", dist: round3(score - 70) };
  if (score >= 50) return { label: "SP 1 (< 50,000)", dist: round3(score - 50) };
  if (score >= 36) return { label: "SP 2 (< 36,000)", dist: round3(score - 36) };
  if (score >= 21) return { label: "SP 3 (< 21,000)", dist: round3(score - 21) };
  if (score >= 6) return { label: "Pengembalian (< 6,000)", dist: round3(score - 6) };
  return { label: "Status Pengembalian", dist: 0 };
}

export function computeLocalAnalyticsEws(params: {
  days: number;
  gender: string;
  classFilter: string;
  santriList: Santri[];
  absensiList: AbsensiRecord[];
  penilaianList: PenilaianRecord[];
  kmiAbsensiList: KmiAbsensiRecord[];
  kesehatanList: KesehatanRecord[];
  perizinanList: PerizinanRecord[];
  settings: AppSettings;
}): AnalyticsEwsResponse {
  const { days, gender, classFilter, settings } = params;
  const endDate = getWIBDate();
  const startDate = addDaysYmd(endDate, -(days - 1));
  const prevStartDate = addDaysYmd(startDate, -days);

  const scopedSantri = params.santriList.filter((s) => {
    if (gender !== "ALL" && s.gender !== gender) return false;
    if (classFilter !== "ALL" && s.class !== classFilter) return false;
    return true;
  });

  const santriById = new Map<string, Santri>();
  scopedSantri.forEach((s) => santriById.set(s.id, s));

  const dateOrder: string[] = [];
  const trendMap = new Map<string, DailyTrendPoint>();
  for (let i = 0; i < days; i++) {
    const ds = addDaysYmd(startDate, i);
    dateOrder.push(ds);
    trendMap.set(ds, {
      date: ds,
      label: shortDateLabel(ds),
      sholatHadir: 0,
      sholatAlpa: 0,
      sholatTotal: 0,
      sholatPct: 0,
      hasanahCount: 0,
      sayyiahCount: 0,
      netScoreDelta: 0,
      kmiHadir: 0,
      kmiAlpa: 0,
      kmiTotal: 0,
      kmiPct: 0,
      kesehatanCount: 0
    });
  }

  const prayerOrder = ["Subuh", "Dhuha", "Dzuhur", "Ashar", "Maghrib", "Isya", "Tahajjud"];
  const prayerMap = new Map<string, PrayerComplianceRow>();
  prayerOrder.forEach((w) => prayerMap.set(w, { waktuSholat: w, hadir: 0, alpa: 0, izinSakit: 0, total: 0, pct: 0 }));

  const classMap = new Map<
    string,
    {
      gender: string;
      santriCount: number;
      sumAkhlak: number;
      sumKmi: number;
      sholatHadir: number;
      sholatTotal: number;
      kmiHadir: number;
      kmiTotal: number;
      hasanahCount: number;
      sayyiahCount: number;
      criticalCount: number;
      highRiskCount: number;
      watchCount: number;
      examRiskCount: number;
    }
  >();

  const getClassAcc = (cls: string, g: string) => {
    const key = cls || "-";
    let entry = classMap.get(key);
    if (!entry) {
      entry = {
        gender: g,
        santriCount: 0,
        sumAkhlak: 0,
        sumKmi: 0,
        sholatHadir: 0,
        sholatTotal: 0,
        kmiHadir: 0,
        kmiTotal: 0,
        hasanahCount: 0,
        sayyiahCount: 0,
        criticalCount: 0,
        highRiskCount: 0,
        watchCount: 0,
        examRiskCount: 0
      };
      classMap.set(key, entry);
    }
    return entry;
  };

  let sumAkhlak = 0;
  let sumKmi = 0;
  scopedSantri.forEach((s) => {
    sumAkhlak += s.currentScore || 70;
    sumKmi += s.kmiScore ?? 70;
    const ca = getClassAcc(s.class, s.gender);
    ca.santriCount++;
    ca.sumAkhlak += s.currentScore || 70;
    ca.sumKmi += s.kmiScore ?? 70;
  });

  const absBySantri = new Map<string, AbsensiRecord[]>();
  const penBySantri = new Map<string, PenilaianRecord[]>();
  const kmiBySantri = new Map<string, KmiAbsensiRecord[]>();
  const kesBySantri = new Map<string, number>();
  const izinBySantri = new Map<string, number>();

  let curSholatHadir = 0;
  let curSholatTotal = 0;
  let curSholatAlpa = 0;
  let prevSholatHadir = 0;
  let prevSholatTotal = 0;

  for (const a of params.absensiList) {
    const s = santriById.get(a.santriId);
    if (!s) continue;
    const d = (a.date || "").slice(0, 10);
    if (d >= startDate && d <= endDate) {
      const list = absBySantri.get(s.id) || [];
      list.push(a);
      absBySantri.set(s.id, list);
      curSholatTotal++;
      const isHadir = a.status === "Hadir";
      const isAlpa = a.status === "Alpa";
      if (isHadir) curSholatHadir++;
      else if (isAlpa) curSholatAlpa++;

      const tp = trendMap.get(d);
      if (tp) {
        tp.sholatTotal++;
        if (isHadir) tp.sholatHadir++;
        else if (isAlpa) tp.sholatAlpa++;
        tp.netScoreDelta = round3(tp.netScoreDelta + (a.scoreImpact || 0));
      }
      const ca = getClassAcc(s.class, s.gender);
      ca.sholatTotal++;
      if (isHadir) ca.sholatHadir++;

      const w = a.waktuSholat || "Subuh";
      const pr = prayerMap.get(w) || { waktuSholat: w, hadir: 0, alpa: 0, izinSakit: 0, total: 0, pct: 0 };
      pr.total++;
      if (isHadir) pr.hadir++;
      else if (isAlpa) pr.alpa++;
      else pr.izinSakit++;
      prayerMap.set(w, pr);
    } else if (d >= prevStartDate && d < startDate) {
      prevSholatTotal++;
      if (a.status === "Hadir") prevSholatHadir++;
    }
  }

  let curHasanah = 0;
  let curSayyiah = 0;
  let prevHasanah = 0;
  let prevSayyiah = 0;
  const violMap = new Map<string, ViolationCategoryStat>();

  for (const p of params.penilaianList) {
    const s = santriById.get(p.santriId);
    if (!s || p.dueProcessStatus === "DIBATALKAN") continue;
    const d = extractPenilaianDate(p);
    if (d >= startDate && d <= endDate) {
      const list = penBySantri.get(s.id) || [];
      list.push(p);
      penBySantri.set(s.id, list);
      if (p.type === "HASANAH") {
        curHasanah++;
      } else if (p.type === "SAYYIAH") {
        curSayyiah++;
        const cat = (p.category || p.unsurName || "Lainnya").trim();
        const cur = violMap.get(cat) || { category: cat, count: 0, totalImpact: 0 };
        cur.count++;
        cur.totalImpact = round3(cur.totalImpact + (p.score || 0));
        violMap.set(cat, cur);
      }
      const tp = trendMap.get(d);
      if (tp) {
        if (p.type === "HASANAH") tp.hasanahCount++;
        else if (p.type === "SAYYIAH") tp.sayyiahCount++;
        tp.netScoreDelta = round3(tp.netScoreDelta + (p.score || 0));
      }
      const ca = getClassAcc(s.class, s.gender);
      if (p.type === "HASANAH") ca.hasanahCount++;
      else if (p.type === "SAYYIAH") ca.sayyiahCount++;
    } else if (d >= prevStartDate && d < startDate) {
      if (p.type === "HASANAH") prevHasanah++;
      else if (p.type === "SAYYIAH") prevSayyiah++;
    }
  }

  let curKmiHadir = 0;
  let curKmiTotal = 0;
  let curKmiAlpa = 0;
  let prevKmiHadir = 0;
  let prevKmiTotal = 0;

  for (const ka of params.kmiAbsensiList) {
    const s = santriById.get(ka.santriId);
    if (!s) continue;
    const list = kmiBySantri.get(s.id) || [];
    list.push(ka);
    kmiBySantri.set(s.id, list);
    const d = (ka.date || "").slice(0, 10);
    if (d >= startDate && d <= endDate) {
      curKmiTotal++;
      if (ka.status === "Hadir") curKmiHadir++;
      else if (ka.status === "Alpa") curKmiAlpa++;
      const tp = trendMap.get(d);
      if (tp) {
        tp.kmiTotal++;
        if (ka.status === "Hadir") tp.kmiHadir++;
        else if (ka.status === "Alpa") tp.kmiAlpa++;
      }
      const ca = getClassAcc(s.class, s.gender);
      ca.kmiTotal++;
      if (ka.status === "Hadir") ca.kmiHadir++;
    } else if (d >= prevStartDate && d < startDate) {
      prevKmiTotal++;
      if (ka.status === "Hadir") prevKmiHadir++;
    }
  }

  let curKesehatan = 0;
  for (const k of params.kesehatanList) {
    if (!santriById.has(k.santriId)) continue;
    const d = (k.tanggal || "").slice(0, 10);
    if (d >= startDate && d <= endDate) {
      curKesehatan++;
      kesBySantri.set(k.santriId, (kesBySantri.get(k.santriId) || 0) + 1);
      const tp = trendMap.get(d);
      if (tp) tp.kesehatanCount++;
    }
  }

  for (const iz of params.perizinanList) {
    if (!santriById.has(iz.santriId) || iz.status === "DITOLAK") continue;
    const d = (iz.tglKeluar || "").slice(0, 10);
    if (d >= startDate && d <= endDate) {
      izinBySantri.set(iz.santriId, (izinBySantri.get(iz.santriId) || 0) + 1);
    }
  }

  const minKmiPct = settings.kmiMinAttendancePct ?? 75;
  const safeKmiPct = settings.kmiSafeAttendancePct ?? 80;
  const maxAlpaJp = settings.kmiMaxAlpaJpUjian ?? 12;
  const kmiPembinaanMin = settings.kmiPembinaanMin ?? 55;

  let critCount = 0;
  let highCount = 0;
  let watchCount = 0;
  let safeCount = 0;
  let examRiskCount = 0;
  let dropAlertCount = 0;

  const ewsList: EwsSantriItem[] = scopedSantri.map((s) => {
    const triggers: EwsTrigger[] = [];
    const recommendations: string[] = [];
    let risk = 0;
    const score = s.currentScore ?? 70;
    const kmiScore = s.kmiScore ?? 70;
    const { label: nextThresholdLabel, dist: distanceToThreshold } = computeNextThreshold(score);

    if (score < 6) {
      risk += 55;
      triggers.push({ code: "SCORE_PENGEMBALIAN", domain: "AKHLAK", label: "Status Pengembalian", severity: "KRITIS", detail: `Skor akhlak ${score.toFixed(3)} di bawah 6,000` });
      recommendations.push("Rapat darurat pimpinan, pengasuhan, dan pemanggilan wali santri segera.");
    } else if (score < 36) {
      risk += 45;
      triggers.push({ code: "SCORE_SP2_SP3", domain: "AKHLAK", label: "Zona SP 2 / SP 3", severity: "KRITIS", detail: `Skor ${score.toFixed(3)}, jarak ${distanceToThreshold.toFixed(3)} menuju ${nextThresholdLabel}` });
      recommendations.push("Jadwalkan konseling intensif BK dan komunikasi resmi dengan wali santri.");
    } else if (score < 50) {
      risk += 34;
      triggers.push({ code: "SCORE_SP1", domain: "AKHLAK", label: "Zona SP 1", severity: "TINGGI", detail: `Skor ${score.toFixed(3)} dalam zona SP 1` });
      recommendations.push("Lakukan pembinaan khusus musyrif kamar & perjanjian tertulis perbaikan sikap.");
    } else if (score < 70) {
      if (distanceToThreshold <= 5) {
        risk += 24;
        triggers.push({ code: "NEAR_SP1", domain: "AKHLAK", label: "Mendekati SP 1", severity: "TINGGI", detail: `Skor ${score.toFixed(3)} berjarak ${distanceToThreshold.toFixed(3)} dari SP 1` });
        recommendations.push("Intervensi preventif BK sebelum santri turun ke status SP 1.");
      } else {
        risk += 14;
        triggers.push({ code: "PERINGATAN_LISAN", domain: "AKHLAK", label: "Peringatan Lisan", severity: "WASPADA", detail: `Skor ${score.toFixed(3)} di bawah batas aman 70,000` });
        recommendations.push("Berikan pendampingan pembina agar skor kembali di atas 70,000.");
      }
    } else if (distanceToThreshold <= 1.5) {
      risk += 8;
      triggers.push({ code: "NEAR_DROP_SAFE", domain: "AKHLAK", label: "Dekat Batas Aman", severity: "WASPADA", detail: `Skor ${score.toFixed(3)} mendekati 70,000` });
    }

    const sAbs = absBySantri.get(s.id) || [];
    const sholatTotal = sAbs.length;
    const sholatHadir = sAbs.filter((a) => a.status === "Hadir").length;
    const sholatAlpa = sAbs.filter((a) => a.status === "Alpa").length;
    const sholatPct = sholatTotal > 0 ? round1((sholatHadir * 100) / sholatTotal) : 100;
    const absImpact = sAbs.reduce((acc, a) => acc + (a.scoreImpact || 0), 0);

    if (sholatAlpa >= 5 || (sholatTotal >= 7 && sholatPct < 70)) {
      risk += 24;
      triggers.push({ code: "SHOLAT_ALPA_TINGGI", domain: "SHOLAT", label: `Alpa Sholat ${sholatAlpa}x`, severity: "KRITIS", detail: `Hadir ${sholatPct}% (${sholatAlpa} alpa dari ${sholatTotal} sesi)` });
      recommendations.push("Koordinasi musyrif asrama untuk pendampingan langsung sholat berjamaah.");
    } else if (sholatAlpa >= 3 || (sholatTotal >= 5 && sholatPct < 82)) {
      risk += 14;
      triggers.push({ code: "SHOLAT_MENURUN", domain: "SHOLAT", label: `Alpa Sholat ${sholatAlpa}x`, severity: "WASPADA", detail: `Hadir ${sholatPct}% (${sholatAlpa} alpa dari ${sholatTotal} sesi)` });
      recommendations.push("Ingatkan kedisiplinan jamaah bersama wali kamar.");
    }

    const sPen = penBySantri.get(s.id) || [];
    const sayyiahCount = sPen.filter((p) => p.type === "SAYYIAH").length;
    const hasanahCount = sPen.filter((p) => p.type === "HASANAH").length;
    const penImpact = sPen.reduce((acc, p) => acc + (p.score || 0), 0);
    const scoreDeltaPeriod = round3(absImpact + penImpact);

    if (sayyiahCount >= 4 || scoreDeltaPeriod <= -1) {
      risk += 22;
      triggers.push({ code: "SAYYIAH_LONJAKAN", domain: "AKHLAK", label: `${sayyiahCount} Pelanggaran`, severity: "KRITIS", detail: `Perubahan skor ${scoreDeltaPeriod.toFixed(3)} pada periode aktif` });
      recommendations.push("Evaluasi pola pelanggaran berulang & susun target perbaikan mingguan.");
    } else if (sayyiahCount >= 2 || scoreDeltaPeriod <= -0.4) {
      risk += 12;
      triggers.push({ code: "SAYYIAH_MENINGKAT", domain: "AKHLAK", label: `${sayyiahCount} Pelanggaran`, severity: "WASPADA", detail: `Perubahan skor ${scoreDeltaPeriod.toFixed(3)} (${sayyiahCount} sayyi'ah)` });
    }

    const sKmi = kmiBySantri.get(s.id) || [];
    let kmiTotal = sKmi.length;
    let kmiHadir = sKmi.filter((x) => x.status === "Hadir").length;
    let kmiAlpa = sKmi.filter((x) => x.status === "Alpa").length;
    if (kmiTotal === 0 && (s.kmiWajibJp || 0) > 0) {
      kmiTotal = s.kmiWajibJp || 0;
      kmiHadir = s.kmiHadirJp || 0;
      kmiAlpa = s.kmiAlpaJp || 0;
    }
    const kmiAttendancePct = kmiTotal > 0 ? round1((kmiHadir * 100) / kmiTotal) : 100;

    const mapelMap = new Map<string, { total: number; hadir: number }>();
    for (const ka of sKmi) {
      const m = (ka.mapelName || "").trim();
      if (!m) continue;
      const cur = mapelMap.get(m) || { total: 0, hadir: 0 };
      cur.total++;
      if (ka.status === "Hadir") cur.hadir++;
      mapelMap.set(m, cur);
    }
    const criticalMapelNames: string[] = [];
    mapelMap.forEach((v, k) => {
      if (v.total > 0 && (v.hadir * 100) / v.total < minKmiPct) {
        criticalMapelNames.push(k);
      }
    });
    criticalMapelNames.sort();

    const examWarning = (kmiTotal > 0 && kmiAttendancePct < minKmiPct) || kmiAlpa >= maxAlpaJp || criticalMapelNames.length > 0;
    if (examWarning) {
      risk += 25;
      triggers.push({
        code: "KMI_UJIAN_KRITIS",
        domain: "KMI",
        label: "Risiko Syarat Ujian KMI",
        severity: "KRITIS",
        detail: criticalMapelNames.length > 0
          ? `${criticalMapelNames.length} mapel di bawah ${minKmiPct}% (${criticalMapelNames.join(", ")})`
          : `Kehadiran KMI ${kmiAttendancePct}% (minimal ${minKmiPct}%), Alpa ${kmiAlpa} JP`
      });
      recommendations.push("Koordinasi segera dengan Bagian Kurikulum KMI & wali kelas terkait kelayakan ujian.");
    } else if (kmiTotal > 0 && kmiAttendancePct <= safeKmiPct) {
      risk += 12;
      triggers.push({ code: "KMI_DEKAT_BATAS", domain: "KMI", label: "Kehadiran KBM Menurun", severity: "WASPADA", detail: `Kehadiran KMI ${kmiAttendancePct}% mendekati batas ${minKmiPct}%` });
      recommendations.push("Pantau kehadiran kelas KBM agar tidak turun di bawah syarat ujian.");
    }

    if (kmiScore < kmiPembinaanMin) {
      risk += 16;
      triggers.push({ code: "KMI_SCORE_LOW", domain: "KMI", label: "Skor KMI Rendah", severity: "TINGGI", detail: `Skor KMI ${kmiScore.toFixed(3)} di bawah ${kmiPembinaanMin}` });
    }

    const recentKesehatan = kesBySantri.get(s.id) || 0;
    if (recentKesehatan >= 3) {
      risk += 8;
      triggers.push({ code: "KESEHATAN_SERING", domain: "KESEHATAN", label: `Poskestren ${recentKesehatan}x`, severity: "WASPADA", detail: `${recentKesehatan} kunjungan poskestren pada periode aktif` });
      recommendations.push("Tinjau kondisi kesehatan fisik santri bersama petugas poskestren.");
    }

    const recentPerizinan = izinBySantri.get(s.id) || 0;
    if (recentPerizinan >= 3) {
      risk += 6;
      triggers.push({ code: "IZIN_SERING", domain: "PERIZINAN", label: `Izin ${recentPerizinan}x`, severity: "WASPADA", detail: `${recentPerizinan} kali izin keluar/pulang pada periode aktif` });
    }

    risk = Math.min(100, risk);
    const riskLevel: EwsSantriItem["riskLevel"] =
      risk >= 65 ? "KRITIS" : risk >= 40 ? "TINGGI" : risk >= 20 ? "WASPADA" : "AMAN";

    if (recommendations.length === 0 && riskLevel !== "AMAN") {
      recommendations.push("Lakukan pemantauan rutin oleh wali kelas dan musyrif asrama.");
    }

    const ca = getClassAcc(s.class, s.gender);
    if (riskLevel === "KRITIS") {
      critCount++;
      ca.criticalCount++;
    } else if (riskLevel === "TINGGI") {
      highCount++;
      ca.highRiskCount++;
    } else if (riskLevel === "WASPADA") {
      watchCount++;
      ca.watchCount++;
    } else {
      safeCount++;
    }
    if (examWarning) {
      examRiskCount++;
      ca.examRiskCount++;
    }
    if (scoreDeltaPeriod <= -0.5) {
      dropAlertCount++;
    }

    return {
      santriId: s.id,
      nis: s.nis,
      name: s.name,
      class: s.class,
      gender: s.gender,
      asrama: s.asrama || "",
      kamar: s.kamar || "",
      avatar: s.avatar || "MZ",
      avatarUrl: s.avatarUrl || "",
      waliName: s.waliName || "",
      waliPhone: s.waliPhone || "",
      musyrifName: s.musyrifName || "",
      currentScore: round3(score),
      status: s.status || "Aman",
      kmiScore: round3(kmiScore),
      kmiStatus: s.kmiStatus || "Aman",
      riskScore: risk,
      riskLevel,
      scoreDeltaPeriod,
      recentSayyiahCount: sayyiahCount,
      recentHasanahCount: hasanahCount,
      recentAlpaSholat: sholatAlpa,
      recentSholatTotal: sholatTotal,
      sholatPct,
      kmiAttendancePct,
      kmiAlpaJp: kmiAlpa,
      kmiWajibJp: kmiTotal,
      examWarning,
      criticalMapelCount: criticalMapelNames.length,
      criticalMapelNames,
      recentKesehatan,
      recentPerizinan,
      nextThresholdLabel,
      distanceToThreshold,
      triggers,
      recommendations
    };
  });

  ewsList.sort((a, b) => b.riskScore - a.riskScore || a.currentScore - b.currentScore || a.name.localeCompare(b.name));

  const dailyTrends = dateOrder.map((ds) => {
    const tp = trendMap.get(ds)!;
    return {
      ...tp,
      sholatPct: tp.sholatTotal > 0 ? round1((tp.sholatHadir * 100) / tp.sholatTotal) : 0,
      kmiPct: tp.kmiTotal > 0 ? round1((tp.kmiHadir * 100) / tp.kmiTotal) : 0
    };
  });

  const classAnalytics: ClassAnalyticsRow[] = Array.from(classMap.entries())
    .map(([className, ca]) => ({
      className,
      gender: ca.gender,
      santriCount: ca.santriCount,
      avgAkhlakScore: ca.santriCount > 0 ? round3(ca.sumAkhlak / ca.santriCount) : 70,
      avgKmiScore: ca.santriCount > 0 ? round3(ca.sumKmi / ca.santriCount) : 70,
      sholatPct: ca.sholatTotal > 0 ? round1((ca.sholatHadir * 100) / ca.sholatTotal) : 0,
      kmiPct: ca.kmiTotal > 0 ? round1((ca.kmiHadir * 100) / ca.kmiTotal) : 0,
      hasanahCount: ca.hasanahCount,
      sayyiahCount: ca.sayyiahCount,
      criticalCount: ca.criticalCount,
      highRiskCount: ca.highRiskCount,
      watchCount: ca.watchCount,
      examRiskCount: ca.examRiskCount
    }))
    .sort((a, b) => a.className.localeCompare(b.className));

  const prayerBreakdown = prayerOrder.map((w) => {
    const pr = prayerMap.get(w)!;
    return {
      ...pr,
      pct: pr.total > 0 ? round1((pr.hadir * 100) / pr.total) : 0
    };
  });

  const topViolationCategories = Array.from(violMap.values())
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
    .slice(0, 8);

  const curSholatPct = curSholatTotal > 0 ? round1((curSholatHadir * 100) / curSholatTotal) : 0;
  const prevSholatPct = prevSholatTotal > 0 ? round1((prevSholatHadir * 100) / prevSholatTotal) : curSholatPct;
  const curKmiPct = curKmiTotal > 0 ? round1((curKmiHadir * 100) / curKmiTotal) : 0;
  const prevKmiPct = prevKmiTotal > 0 ? round1((prevKmiHadir * 100) / prevKmiTotal) : curKmiPct;

  return {
    success: true,
    generatedAt: `${endDate} (Lokal)`,
    scopeGender: gender,
    scopeClass: classFilter,
    summary: {
      days,
      startDate,
      endDate,
      totalSantri: scopedSantri.length,
      avgAkhlakScore: scopedSantri.length > 0 ? round3(sumAkhlak / scopedSantri.length) : 70,
      avgKmiScore: scopedSantri.length > 0 ? round3(sumKmi / scopedSantri.length) : 70,
      sholatAttendancePct: curSholatPct,
      kmiAttendancePct: curKmiPct,
      ewsCriticalCount: critCount,
      ewsHighCount: highCount,
      ewsWatchCount: watchCount,
      ewsSafeCount: safeCount,
      examRiskCount,
      scoreDropAlertCount: dropAlertCount,
      periodHasanahCount: curHasanah,
      periodSayyiahCount: curSayyiah,
      periodAlpaSholat: curSholatAlpa,
      periodAlpaKmi: curKmiAlpa,
      periodKesehatanCount: curKesehatan,
      deltaVsPrevPeriod: {
        sholatPctDelta: round1(curSholatPct - prevSholatPct),
        kmiPctDelta: round1(curKmiPct - prevKmiPct),
        sayyiahDelta: curSayyiah - prevSayyiah,
        hasanahDelta: curHasanah - prevHasanah
      }
    },
    dailyTrends,
    classAnalytics,
    prayerBreakdown,
    topViolationCategories,
    ewsList
  };
}
