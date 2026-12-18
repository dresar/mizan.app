export type KmiAbsensiStatus = "Hadir" | "Izin" | "Sakit" | "Alpa";

export type KmiApprovalStatus = "MENUNGGU" | "DISETUJUI" | "DITOLAK";

export type KmiPenilaianType = "PRESTASI" | "PELANGGARAN";

export type KmiTingkat = "Ringan" | "Sedang" | "Berat";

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
  status: KmiAbsensiStatus;
  scoreImpact: number;
  izinId?: string;
  notes?: string;
  createdAt: string;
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
  jpRange?: string;
  location?: string;
  notes?: string;
  proofUrl?: string;
  proofFileName?: string;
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

export interface KmiComputedStats {
  hadirJp: number;
  izinJp: number;
  sakitJp: number;
  alpaJp: number;
  wajibJp: number;
  attendancePct: number;
  effectiveDays: number;
  kmiScore: number;
  statusInfo: KmiAcademicStatusInfo;
}

export interface KmiExternalHint {
  hasIzinPengasuhan: boolean;
  izinLabel: string;
  izinDetail: string;
  hasPoskestren: boolean;
  kesehatanLabel: string;
  kesehatanDetail: string;
}
