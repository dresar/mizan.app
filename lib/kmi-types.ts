export type KmiAbsensiStatus = "Hadir" | "Terlambat" | "Izin" | "Sakit" | "Alpa";

export type KmiApprovalStatus = "MENUNGGU" | "DISETUJUI" | "DITOLAK";

export type KmiPenilaianType = "PRESTASI" | "PELANGGARAN";

export type KmiTingkat = "Ringan" | "Sedang" | "Berat";

export type KmiAttendanceGrade = "AMAN" | "PERINGATAN" | "KRITIS";

export interface KmiAbsensiRecord {
  id: string;
  santriId: string;
  santriName: string;
  santriClass: string;
  gender: "Putra" | "Putri" | string;
  petugasId: string;
  petugasName: string;
  date: string;
  jpSlot: number;
  mapelId?: string;
  mapelName?: string;
  jadwalId?: string;
  semester?: string;
  academicYear?: string;
  status: KmiAbsensiStatus;
  scoreImpact: number;
  izinId?: string;
  notes?: string;
  updatedBy?: string;
  updatedAt?: string;
  createdAt: string;
}

export interface KmiMapelRecord {
  id: string;
  code: string;
  name: string;
  kelompok: string;
  tingkat: string;
  gender: "Semua" | "Putra" | "Putri" | string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface KmiJadwalRecord {
  id: string;
  dayOfWeek: number;
  jpSlot: number;
  class: string;
  gender: "Semua" | "Putra" | "Putri" | string;
  mapelId: string;
  mapelName: string;
  guruId?: string;
  guruName?: string;
  academicYear?: string;
  semester?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface KmiJurnalRecord {
  id: string;
  date: string;
  class: string;
  gender: "Putra" | "Putri" | string;
  jpSlot: number;
  mapelId?: string;
  mapelName?: string;
  materi: string;
  guruId?: string;
  guruName?: string;
  semester?: string;
  academicYear?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface KmiIzinSekolahRecord {
  id: string;
  santriId: string;
  santriName: string;
  santriClass: string;
  gender: "Putra" | "Putri" | string;
  date: string;
  mode: "harian" | "jp" | string;
  jpStart: number;
  jpEnd: number;
  status: "Izin" | "Sakit" | string;
  approvalStatus: KmiApprovalStatus;
  alasan: string;
  refPengasuhan?: string;
  petugasId: string;
  petugasName: string;
  createdAt: string;
}

export interface KmiHolidayRecord {
  id: string;
  date: string;
  keterangan: string;
  scope: "Semua" | "Putra" | "Putri" | string;
  createdBy?: string;
  createdAt?: string;
}

export interface KmiCategoryRecord {
  id: string;
  type: KmiPenilaianType;
  category: string;
  indicatorText: string;
  tingkat: KmiTingkat;
  defaultScore: number;
  createdAt?: string;
}

export interface KmiPenilaianRecord {
  id: string;
  santriId: string;
  santriName: string;
  santriClass: string;
  gender: "Putra" | "Putri" | string;
  petugasId: string;
  petugasName: string;
  type: KmiPenilaianType;
  category: string;
  indicatorText: string;
  tingkat: KmiTingkat | string;
  score: number;
  date: string;
  mapelId?: string;
  mapelName?: string;
  jpRange?: string;
  location?: string;
  followUp?: string;
  notes?: string;
  proofUrl?: string;
  proofFileName?: string;
  semester?: string;
  academicYear?: string;
  updatedBy?: string;
  updatedAt?: string;
  createdAt: string;
}

export interface KmiAcademicStatusInfo {
  status: string;
  label: string;
  color: string;
  textClass: string;
  bg: string;
  border: string;
  examWarning: boolean;
  examWarningReason: string;
}

export interface KmiMapelAttendanceStat {
  mapelId: string;
  mapelName: string;
  kelompok?: string;
  totalSessions: number;
  hadir: number;
  terlambat: number;
  izin: number;
  sakit: number;
  alpa: number;
  attendancePct: number;
  grade: KmiAttendanceGrade;
  label: string;
  textClass: string;
  bg: string;
  border: string;
}

export interface KmiComputedStats {
  hadirJp: number;
  izinJp: number;
  sakitJp: number;
  alpaJp: number;
  terlambatJp: number;
  wajibJp: number;
  attendancePct: number;
  effectiveDays: number;
  kmiScore: number;
  statusInfo: KmiAcademicStatusInfo;
  perMapel: KmiMapelAttendanceStat[];
  mapelWarnings: string[];
}

export interface KmiExternalHint {
  hasIzinPengasuhan: boolean;
  izinLabel: string;
  izinDetail: string;
  hasPoskestren: boolean;
  kesehatanLabel: string;
  kesehatanDetail: string;
}
