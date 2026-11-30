export function getWIBDate(val?: Date | string | number | null): string {
  const d = val ? new Date(val) : new Date();
  const valid = isNaN(d.getTime()) ? new Date() : d;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(valid);
}

export function getWIBTime(val?: Date | string | number | null, withSeconds: boolean = false): string {
  const d = val ? new Date(val) : new Date();
  const valid = isNaN(d.getTime()) ? new Date() : d;
  const opts: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
    hour12: false
  };
  if (withSeconds) opts.second = "2-digit";
  return new Intl.DateTimeFormat("id-ID", opts).format(valid).replace(/\./g, ":");
}

export function formatWIBDate(
  val?: Date | string | number | null,
  format: "full" | "long" | "short" = "long"
): string {
  const d = val ? new Date(val) : new Date();
  const valid = isNaN(d.getTime()) ? new Date() : d;
  const opts: Intl.DateTimeFormatOptions = {
    timeZone: "Asia/Jakarta"
  };
  if (format === "full") {
    opts.weekday = "long";
    opts.day = "numeric";
    opts.month = "long";
    opts.year = "numeric";
  } else if (format === "short") {
    opts.day = "numeric";
    opts.month = "short";
    opts.year = "numeric";
  } else {
    opts.day = "numeric";
    opts.month = "long";
    opts.year = "numeric";
  }
  return new Intl.DateTimeFormat("id-ID", opts).format(valid);
}

export function formatWIBDateTime(
  val?: Date | string | number | null,
  withSeconds: boolean = false
): string {
  const d = val ? new Date(val) : new Date();
  const valid = isNaN(d.getTime()) ? new Date() : d;
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta"
  }).format(valid);
  const timePart = getWIBTime(valid, withSeconds);
  return `${datePart} • ${timePart} WIB`;
}

export function parseWIBTimestamp(raw?: string): number {
  if (!raw) return NaN;
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  if (trimmed.includes("T") || trimmed.endsWith("Z")) {
    return Date.parse(trimmed);
  }
  if (/^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const withSec = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
    return Date.parse(`${withSec.replace(" ", "T")}+07:00`);
  }
  return Date.parse(trimmed);
}

export function isVideoProof(url?: string, name?: string): boolean {
  const target = (url || name || "").toLowerCase();
  return /\.(mp4|webm|mov|m4v|avi|3gp)(\?|$)/.test(target);
}
