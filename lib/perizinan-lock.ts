import { AppSettings, PerizinanRecord, Santri } from "./mock-data";
import { getWIBDate } from "./date-utils";

export function parseWIBDateTime(value?: string): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00+07:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}:00+07:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed.replace(" ", "T")}:00+07:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatLockDateTimeID(value?: string): string {
  const parsed = parseWIBDateTime(value);
  if (!parsed) return value || "-";
  const isDateOnly = Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value.trim()));
  if (isDateOnly) {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(parsed);
  }
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(parsed);
  return `${formatted} WIB`;
}

export function getWIBDateTimeInputValue(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const hr = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hr}:${map.minute}`;
}

export function getRelativePresetDateTime(daysFromNow: number): string {
  const target = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(target);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}T23:59`;
}

export function getNextSemesterStartDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric"
  }).formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const year = Number(map.year || now.getFullYear());
  const month = Number(map.month || now.getMonth() + 1);
  if (month >= 7) {
    return `${year + 1}-01-01`;
  }
  return `${year}-07-01`;
}

export function getAddMonthsDate(months: number, now = new Date()): string {
  const d = new Date(now.getTime());
  d.setMonth(d.getMonth() + months);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
}

export function isGlobalIzinLocked(
  settings?: AppSettings | null,
  gender?: string,
  now = new Date()
) {
  if (!settings?.izinGlobalLockActive || !settings?.izinGlobalLockUntil) {
    return {
      locked: false,
      until: "",
      reason: "",
      scope: settings?.izinGlobalLockScope || "Semua",
      lockedBy: settings?.izinGlobalLockedBy || ""
    };
  }

  const untilDate = parseWIBDateTime(settings.izinGlobalLockUntil);
  if (!untilDate || now.getTime() >= untilDate.getTime()) {
    return {
      locked: false,
      until: settings.izinGlobalLockUntil,
      reason: settings.izinGlobalLockReason || "",
      scope: settings.izinGlobalLockScope || "Semua",
      lockedBy: settings.izinGlobalLockedBy || ""
    };
  }

  const scope = settings.izinGlobalLockScope || "Semua";
  const matchesGender =
    scope === "Semua" ||
    !gender ||
    scope.toLowerCase() === gender.toLowerCase();

  return {
    locked: matchesGender,
    until: settings.izinGlobalLockUntil,
    reason: settings.izinGlobalLockReason || "Perizinan ditutup sementara",
    scope,
    lockedBy: settings.izinGlobalLockedBy || "Pengasuhan"
  };
}

export function isSantriIzinLocked(santri?: Santri | null, now = new Date()) {
  if (!santri?.izinLockedUntil) {
    return {
      locked: false,
      until: "",
      reason: "",
      lockedBy: ""
    };
  }

  const untilDate = parseWIBDateTime(santri.izinLockedUntil);
  if (!untilDate || now.getTime() >= untilDate.getTime()) {
    return {
      locked: false,
      until: santri.izinLockedUntil,
      reason: santri.izinLockReason || "",
      lockedBy: santri.izinLockedBy || ""
    };
  }

  return {
    locked: true,
    until: santri.izinLockedUntil,
    reason: santri.izinLockReason || "Dikunci oleh Pengasuhan / BK",
    lockedBy: santri.izinLockedBy || "Pengasuhan"
  };
}

export function countSantriPerizinan(perizinanList: PerizinanRecord[]): Record<string, number> {
  const counts: Record<string, number> = {};
  const currentMonthWIB = getWIBDate(new Date()).slice(0, 7);
  for (const p of perizinanList) {
    if (p.status === "DITOLAK") continue;
    const isActive = p.status === "MENUNGGU" || p.status === "DISETUJUI" || p.status === "BERJALAN";
    const recordMonth = (p.createdAt || p.tglKeluar || "").slice(0, 7);
    if (!isActive && recordMonth !== currentMonthWIB) continue;
    counts[p.santriId] = (counts[p.santriId] || 0) + 1;
  }
  return counts;
}

export function getSambanganStatusBadgeClass(status: string): string {
  switch (status) {
    case "MENUNGGU":
      return "bg-amber-100 text-amber-800";
    case "TERKONFIRMASI":
    case "SELESAI":
      return "bg-emerald-100 text-emerald-800";
    case "DITOLAK":
    case "BATAL":
      return "bg-rose-100 text-rose-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}
