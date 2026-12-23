"use client";

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Role,
  UserProfile,
  Santri,
  GuruMonitoring,
  Kategori,
  Unsur,
  Indikator,
  IndikatorType,
  PenilaianRecord,
  AbsensiRecord,
  AppSettings,
  StatusGuru,
  StatusSantri,
  StatusAbsensi,
  DEFAULT_SETTINGS,
  getSantriDisciplineStatus,
  AIAnalysisResult,
  FeedbackRecord,
  FeedbackStatus,
  FeedbackType,
  MizanNotification,
  INITIAL_CLASSES,
  INITIAL_CATEGORIES,
  TahfidzRecord,
  KesehatanRecord,
  PerizinanRecord,
  SambanganRecord,
  CatatanMusyrif,
  KeaktifanRecord,
  NilaiMateriConfigItem,
  NilaiMateriRecord,
  DEFAULT_NILAI_MATERI_CONFIG
} from "./mock-data";
import { formatWIBDate, formatWIBDateTime, getWIBDate, getWIBTime } from "./date-utils";
import { setGlobalActiveSemester, setGlobalRaporOfficials, setGlobalNilaiMateriList, setGlobalAppSettings, setGlobalKmiData } from "./pdf-generator";
import type {
  KmiAbsensiRecord,
  KmiApprovalStatus,
  KmiCategoryRecord,
  KmiHolidayRecord,
  KmiIzinSekolahRecord,
  KmiJadwalRecord,
  KmiJurnalRecord,
  KmiMapelRecord,
  KmiPenilaianRecord
} from "./kmi-types";
import {
  fetchKmiAbsensi,
  fetchKmiIzin,
  fetchKmiPenilaian,
  fetchKmiCategories,
  fetchKmiHolidays,
  fetchKmiMapel,
  fetchKmiJadwal,
  fetchKmiJurnal,
  postKmiAbsensiBatch,
  putKmiAbsensi,
  deleteKmiAbsensiApi,
  postKmiIzin,
  patchApproveKmiIzin,
  deleteKmiIzinApi,
  postKmiPenilaian,
  deleteKmiPenilaianApi,
  postKmiCategory,
  putKmiCategory,
  deleteKmiCategoryApi,
  postKmiHoliday,
  deleteKmiHolidayApi,
  postKmiMapel,
  putKmiMapel,
  deleteKmiMapelApi,
  postKmiJadwal,
  putKmiJadwal,
  deleteKmiJadwalApi
} from "./kmi-api";
import {
  OfflineQueueItem,
  listOfflineQueue,
  enqueueOfflineMutation,
  updateOfflineQueueItem,
  removeOfflineQueueItem,
  clearOfflineQueue,
  saveOfflineSnapshot,
  loadOfflineSnapshot,
  subscribeOfflineQueueUpdates,
  isOfflineNetworkFailure,
  requestWarmCacheRoutes
} from "./offline-queue";

export type { UserProfile, MizanNotification } from "./mock-data";
export type { OfflineQueueItem } from "./offline-queue";

export interface ToastItem {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

export type ThemeMode = "light" | "dark" | "system";

export interface ClassInfo {
  id: string;
  name: string;
  gender: "Putra" | "Putri";
  waliKelas: string;
  guruId: string;
  pendampingWali?: string;
  pendampingId?: string;
  asistenWali?: string[];
  studentCount: number;
  avgScore: number;
}

interface MizanContextType {
  theme: ThemeMode;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  currentUser: UserProfile;
  activeRole: Role | null;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  userList: UserProfile[];
  switchRole: (role: Role, userId?: string) => void;
  loginUser: (user: UserProfile, token?: string) => void;
  logoutUser: () => void;
  updateUserAvatar: (avatarUrl: string) => void;
  santriList: Santri[];
  accessibleSantriList: Santri[];
  getSantri: (id: string) => Santri | undefined;
  addSantri: (santriData: Partial<Santri>) => Promise<{ success: boolean; message: string }>;
  importSantriBatch: (batch: Array<Partial<Santri>>) => Promise<{ success: boolean; message: string }>;
  updateSantri: (id: string, santriData: Partial<Santri>) => Promise<{ success: boolean; message: string }>;
  deleteSantri: (id: string) => Promise<{ success: boolean; message: string }>;
  deleteSantriBulk: (ids: string[]) => Promise<{ success: boolean; message: string }>;
  categories: Kategori[];
  guruList: GuruMonitoring[];
  setGuruStatus: (guruId: string, status: StatusGuru) => void;
  penilaianList: PenilaianRecord[];
  addPenilaian: (record: Omit<PenilaianRecord, "id" | "createdAt" | "dateKey"> & { createdAt?: string; dateKey?: string }) => Promise<{ success: boolean; message: string }>;
  updatePenilaian: (id: string, payload: Partial<PenilaianRecord>) => Promise<{ success: boolean; message: string }>;
  deletePenilaian: (id: string) => void;
  deletePenilaianBulk: (ids: string[]) => Promise<{ success: boolean; message: string }>;
  submitSanggahan: (penilaianId: string, reason: string) => Promise<{ success: boolean; message: string }>;
  resolveSanggahan: (penilaianId: string, decision: "TERIMA" | "TOLAK", staffName?: string, notes?: string) => Promise<{ success: boolean; message: string }>;
  absensiList: AbsensiRecord[];
  batchAddAbsensi: (records: Omit<AbsensiRecord, "id" | "createdAt">[], proofUrl?: string) => Promise<{ success: boolean; message: string; queued?: boolean }>;
  updateAbsensi: (id: string, status: StatusAbsensi, notes?: string) => Promise<{ success: boolean; message: string }>;
  deleteAbsensi: (id: string) => Promise<{ success: boolean; message: string }>;
  deleteAbsensiBulk: (ids: string[]) => Promise<{ success: boolean; message: string }>;
  kelasList: string[];
  classList: ClassInfo[];
  addClass: (newClass: string, gender?: "Putra" | "Putri", waliKelas?: string, guruId?: string, pendampingWali?: string, pendampingId?: string, asistenWali?: string[]) => Promise<{ success: boolean; message: string }>;
  updateClass: (name: string, data: { newName?: string; gender?: "Putra" | "Putri"; waliKelas?: string; guruId?: string; pendampingWali?: string; pendampingId?: string; asistenWali?: string[] }) => Promise<{ success: boolean; message: string }>;
  removeClass: (className: string) => void;
  removeClassBulk: (classNames: string[]) => Promise<{ success: boolean; message: string }>;
  settings: AppSettings;
  updateSettings: (newSettings: Partial<AppSettings>, options?: { applyToSantri?: boolean; applyToIndicators?: boolean }) => Promise<{ success: boolean; message: string }>;
  toasts: ToastItem[];
  showToast: (message: string, type?: "success" | "error" | "info") => void;
  dismissToast: (id: string) => void;
  addIndikatorToUnsur: (unsurId: string, ind: Omit<Indikator, "id">) => void;
  updateIndikatorItem: (indId: string, updated: Partial<Indikator>) => void;
  deleteIndikatorItem: (indId: string) => void;
  addCategory: (code: string, name: string) => void;
  updateCategory: (oldCode: string, code: string, name: string) => Promise<{ success: boolean; message: string }>;
  deleteCategory: (code: string) => Promise<{ success: boolean; message: string }>;
  addUnsurToCategory: (categoryName: string, unsurName: string, type?: IndikatorType) => Promise<{ success: boolean; message: string }>;
  updateUnsur: (id: string, categoryName: string, name: string, type?: IndikatorType) => Promise<{ success: boolean; message: string }>;
  deleteUnsur: (id: string) => Promise<{ success: boolean; message: string }>;
  addUser: (userData: Partial<UserProfile> & { password?: string }) => Promise<{ success: boolean; message: string; id?: string }>;
  updateUser: (id: string, data: Partial<UserProfile> & { password?: string }) => Promise<{ success: boolean; message: string }>;
  deleteUser: (id: string) => Promise<{ success: boolean; message: string }>;
  deleteUserBulk: (ids: string[]) => Promise<{ success: boolean; message: string }>;
  refreshData: () => Promise<void>;
  isDbConnected: boolean;
  isMobileNavOpen: boolean;
  setIsMobileNavOpen: (open: boolean) => void;
  feedbackList: FeedbackRecord[];
  addFeedback: (data: Omit<FeedbackRecord, "id" | "createdAt" | "status">) => Promise<{ success: boolean; data?: FeedbackRecord; message: string }>;
  updateFeedbackStatus: (id: string, status: FeedbackStatus, adminNotes?: string, aiAnalysis?: AIAnalysisResult, customPrompt?: string) => Promise<{ success: boolean; message: string }>;
  deleteFeedback: (id: string) => Promise<{ success: boolean; message: string }>;
  isFeedbackModalOpen: boolean;
  setIsFeedbackModalOpen: (open: boolean) => void;
  feedbackInitialType: FeedbackType;
  openFeedbackModal: (type?: FeedbackType) => void;
  notificationList: MizanNotification[];
  readNotifIds: string[];
  addNotification: (item: Omit<MizanNotification, "id" | "createdAt">) => Promise<{ success: boolean; message: string }>;
  updateNotification: (id: string, updates: Partial<MizanNotification>) => Promise<{ success: boolean; message: string }>;
  deleteNotification: (id: string) => Promise<{ success: boolean; message: string }>;
  toggleNotificationActive: (id: string, currentActive: boolean) => Promise<{ success: boolean; message: string }>;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  tahfidzList: TahfidzRecord[];
  addTahfidz: (data: Omit<TahfidzRecord, "id" | "createdAt">) => Promise<{ success: boolean; message: string }>;
  updateTahfidz: (id: string, payload: Partial<TahfidzRecord>) => Promise<{ success: boolean; message: string }>;
  deleteTahfidz: (id: string) => Promise<{ success: boolean; message: string }>;
  deleteTahfidzBulk: (ids: string[]) => Promise<{ success: boolean; message: string }>;
  kesehatanList: KesehatanRecord[];
  addKesehatan: (data: Omit<KesehatanRecord, "id" | "createdAt">) => Promise<{ success: boolean; message: string }>;
  updateKesehatan: (id: string, payload: Partial<KesehatanRecord>) => Promise<{ success: boolean; message: string }>;
  deleteKesehatan: (id: string) => Promise<{ success: boolean; message: string }>;
  perizinanList: PerizinanRecord[];
  addPerizinan: (data: Omit<PerizinanRecord, "id" | "createdAt" | "qrCodeToken" | "status"> & { bypassLock?: boolean }) => Promise<{ success: boolean; message: string }>;
  updatePerizinan: (data: Partial<PerizinanRecord> & { id: string }) => Promise<{ success: boolean; message: string }>;
  deletePerizinan: (id: string) => Promise<{ success: boolean; message: string }>;
  approvePerizinan: (id: string, status: "DISETUJUI" | "DITOLAK") => Promise<{ success: boolean; message: string }>;
  updatePerizinanSettings: (payload: {
    izinGlobalLockActive: boolean;
    izinGlobalLockUntil: string;
    izinGlobalLockReason: string;
    izinGlobalLockScope: string;
    izinFrequentLimit: number;
  }) => Promise<{ success: boolean; message: string }>;
  updateSantriIzinLock: (payload: {
    santriId: string;
    izinLockedUntil: string;
    izinLockReason: string;
  }) => Promise<{ success: boolean; message: string }>;
  verifyGatePass: (token: string, action: "KELUAR" | "KEMBALI") => Promise<{ success: boolean; data?: PerizinanRecord; message: string }>;
  sambanganList: SambanganRecord[];
  addSambangan: (data: Omit<SambanganRecord, "id" | "createdAt" | "status">) => Promise<{ success: boolean; message: string }>;
  updateSambangan: (id: string, payload: Partial<SambanganRecord>) => Promise<{ success: boolean; message: string }>;
  approveSambangan: (id: string, status: "TERKONFIRMASI" | "DITOLAK" | "SELESAI" | "BATAL") => Promise<{ success: boolean; message: string }>;
  deleteSambangan: (id: string) => Promise<{ success: boolean; message: string }>;
  catatanMusyrifList: CatatanMusyrif[];
  addCatatanMusyrif: (data: Omit<CatatanMusyrif, "id" | "createdAt">) => Promise<{ success: boolean; message: string }>;
  updateCatatanMusyrif: (id: string, payload: Partial<CatatanMusyrif>) => Promise<{ success: boolean; message: string }>;
  deleteCatatanMusyrif: (id: string) => Promise<{ success: boolean; message: string }>;
  keaktifanList: KeaktifanRecord[];
  addKeaktifan: (data: Omit<KeaktifanRecord, "id" | "createdAt">) => Promise<{ success: boolean; message: string }>;
  updateKeaktifan: (id: string, payload: Partial<KeaktifanRecord>) => Promise<{ success: boolean; message: string }>;
  deleteKeaktifan: (id: string) => Promise<{ success: boolean; message: string }>;
  nilaiMateriConfig: NilaiMateriConfigItem[];
  nilaiMateriList: NilaiMateriRecord[];
  updateNilaiMateriConfig: (config: NilaiMateriConfigItem[]) => Promise<{ success: boolean; message: string }>;
  saveNilaiMateriBatch: (payload: {
    santriId: string;
    santriName: string;
    santriClass: string;
    gender: string;
    semester: string;
    items: Array<{ materi: string; subMateri: string; nilai: number; catatan?: string }>;
  }) => Promise<{ success: boolean; message: string }>;
  deleteNilaiMateri: (id: string) => Promise<{ success: boolean; message: string }>;
  getAuthHeaders: (withJson?: boolean) => Record<string, string>;
  kmiAbsensiList: KmiAbsensiRecord[];
  kmiIzinList: KmiIzinSekolahRecord[];
  kmiHolidays: KmiHolidayRecord[];
  kmiCategories: KmiCategoryRecord[];
  kmiPenilaianList: KmiPenilaianRecord[];
  kmiMapelList: KmiMapelRecord[];
  kmiJadwalList: KmiJadwalRecord[];
  kmiJurnalList: KmiJurnalRecord[];
  saveKmiAbsensiBatch: (payload: Parameters<typeof postKmiAbsensiBatch>[0]) => Promise<{ success: boolean; message: string }>;
  updateKmiAbsensiItem: (payload: Parameters<typeof putKmiAbsensi>[0]) => Promise<{ success: boolean; message: string }>;
  deleteKmiAbsensiItem: (id: string) => Promise<{ success: boolean; message: string }>;
  addKmiIzin: (payload: Parameters<typeof postKmiIzin>[0]) => Promise<{ success: boolean; message: string }>;
  approveKmiIzinItem: (id: string, approvalStatus: Extract<KmiApprovalStatus, "DISETUJUI" | "DITOLAK">) => Promise<{ success: boolean; message: string }>;
  deleteKmiIzinItem: (id: string) => Promise<{ success: boolean; message: string }>;
  addKmiPenilaian: (payload: Parameters<typeof postKmiPenilaian>[0]) => Promise<{ success: boolean; message: string }>;
  deleteKmiPenilaianItem: (id: string) => Promise<{ success: boolean; message: string }>;
  addKmiCategory: (payload: Parameters<typeof postKmiCategory>[0]) => Promise<{ success: boolean; message: string }>;
  updateKmiCategoryItem: (payload: Parameters<typeof putKmiCategory>[0]) => Promise<{ success: boolean; message: string }>;
  deleteKmiCategoryItem: (id: string) => Promise<{ success: boolean; message: string }>;
  addKmiHoliday: (payload: Parameters<typeof postKmiHoliday>[0]) => Promise<{ success: boolean; message: string }>;
  deleteKmiHolidayItem: (id: string) => Promise<{ success: boolean; message: string }>;
  addKmiMapel: (payload: Parameters<typeof postKmiMapel>[0]) => Promise<{ success: boolean; message: string }>;
  updateKmiMapelItem: (payload: Parameters<typeof putKmiMapel>[0]) => Promise<{ success: boolean; message: string }>;
  deleteKmiMapelItem: (id: string) => Promise<{ success: boolean; message: string }>;
  addKmiJadwal: (payload: Parameters<typeof postKmiJadwal>[0]) => Promise<{ success: boolean; message: string }>;
  updateKmiJadwalItem: (payload: Parameters<typeof putKmiJadwal>[0]) => Promise<{ success: boolean; message: string }>;
  deleteKmiJadwalItem: (id: string) => Promise<{ success: boolean; message: string }>;
  isOnline: boolean;
  offlineQueue: OfflineQueueItem[];
  pendingSyncCount: number;
  failedSyncCount: number;
  isSyncingQueue: boolean;
  lastSyncedAt: string | null;
  lastCacheSavedAt: string | null;
  syncOfflineQueue: () => Promise<{ synced: number; failed: number; remaining: number }>;
  retryOfflineItem: (id: string) => Promise<void>;
  removeOfflineItem: (id: string) => Promise<void>;
  clearFailedOfflineItems: () => Promise<void>;
  clearAllOfflineItems: () => Promise<void>;
  warmOfflineCache: (routes?: string[]) => Promise<boolean>;
}

const MizanContext = createContext<MizanContextType | undefined>(undefined);

const STORAGE_KEY_ROLE = "mizan_role_state_v4";
const STORAGE_KEY_USER = "mizan_user_id_v4";

const GUEST_USER: UserProfile = {
  id: "",
  username: "",
  name: "Tamu",
  role: "GURU",
  roleTitle: "",
  avatarInitials: "TM",
  gender: "Putra",
  assignedClass: ""
};

export function MizanProvider({ children }: { children: React.ReactNode }) {
  const [activeRole, setActiveRole] = useState<Role | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile>(GUEST_USER);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [userList, setUserList] = useState<UserProfile[]>([]);
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [kelasList, setKelasList] = useState<string[]>(INITIAL_CLASSES);
  const [classList, setClassList] = useState<ClassInfo[]>([]);
  const [categories, setCategories] = useState<Kategori[]>(INITIAL_CATEGORIES);
  const [guruList, setGuruList] = useState<GuruMonitoring[]>([]);
  const [penilaianList, setPenilaianList] = useState<PenilaianRecord[]>([]);
  const [absensiList, setAbsensiList] = useState<AbsensiRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const [isDbConnected, setIsDbConnected] = useState(false);
  const [feedbackList, setFeedbackList] = useState<FeedbackRecord[]>([]);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState<boolean>(false);
  const [feedbackInitialType, setFeedbackInitialType] = useState<FeedbackType>("SARAN");
  const [notificationList, setNotificationList] = useState<MizanNotification[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [tahfidzList, setTahfidzList] = useState<TahfidzRecord[]>([]);
  const [kesehatanList, setKesehatanList] = useState<KesehatanRecord[]>([]);
  const [perizinanList, setPerizinanList] = useState<PerizinanRecord[]>([]);
  const [sambanganList, setSambanganList] = useState<SambanganRecord[]>([]);
  const [catatanMusyrifList, setCatatanMusyrifList] = useState<CatatanMusyrif[]>([]);
  const [keaktifanList, setKeaktifanList] = useState<KeaktifanRecord[]>([]);
  const [nilaiMateriConfig, setNilaiMateriConfig] = useState<NilaiMateriConfigItem[]>(DEFAULT_NILAI_MATERI_CONFIG);
  const [nilaiMateriList, setNilaiMateriList] = useState<NilaiMateriRecord[]>([]);
  const [kmiAbsensiList, setKmiAbsensiList] = useState<KmiAbsensiRecord[]>([]);
  const [kmiIzinList, setKmiIzinList] = useState<KmiIzinSekolahRecord[]>([]);
  const [kmiHolidays, setKmiHolidays] = useState<KmiHolidayRecord[]>([]);
  const [kmiCategories, setKmiCategories] = useState<KmiCategoryRecord[]>([]);
  const [kmiPenilaianList, setKmiPenilaianList] = useState<KmiPenilaianRecord[]>([]);
  const [kmiMapelList, setKmiMapelList] = useState<KmiMapelRecord[]>([]);
  const [kmiJadwalList, setKmiJadwalList] = useState<KmiJadwalRecord[]>([]);
  const [kmiJurnalList, setKmiJurnalList] = useState<KmiJurnalRecord[]>([]);
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [isSyncingQueue, setIsSyncingQueue] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastCacheSavedAt, setLastCacheSavedAt] = useState<string | null>(null);
  const syncingQueueRef = useRef<boolean>(false);

  useEffect(() => {
    setGlobalKmiData(kmiAbsensiList, kmiPenilaianList, kmiHolidays);
  }, [kmiAbsensiList, kmiPenilaianList, kmiHolidays]);

  useEffect(() => {
    setGlobalAppSettings(settings);
    if (settings?.activeSemester) {
      setGlobalActiveSemester(settings.activeSemester);
    }
    setGlobalRaporOfficials({
      ketuaPengasuhanPutra: settings?.ketuaPengasuhanPutra,
      ketuaPengasuhanPutri: settings?.ketuaPengasuhanPutri,
      pimpinanPonpesPutra: settings?.pimpinanPonpesPutra,
      pimpinanPonpesPutri: settings?.pimpinanPonpesPutri
    });
  }, [
    settings
  ]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const logoUrl = settings?.appLogoUrl?.trim();
    if (!logoUrl) return;
    const links = document.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
    );
    links.forEach((link) => {
      link.href = logoUrl;
    });
  }, [settings?.appLogoUrl]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedTheme = (localStorage.getItem("mizan_theme") as ThemeMode) || "light";
        if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
          setThemeState(savedTheme);
        }
      } catch {
        void 0;
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const updateResolved = () => {
      let active: "light" | "dark" = "light";
      if (theme === "system") {
        active = mediaQuery.matches ? "dark" : "light";
      } else {
        active = theme;
      }
      setResolvedTheme(active);

      const root = document.documentElement;
      if (active === "dark") {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    };

    updateResolved();

    const listener = () => {
      if (theme === "system") {
        updateResolved();
      }
    };

    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, [theme]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem("mizan_theme", newTheme);
    } catch {
      void 0;
    }
  };

  const toggleTheme = () => {
    if (theme === "light") {
      setTheme("dark");
    } else if (theme === "dark") {
      setTheme("system");
    } else {
      setTheme("light");
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const stored = localStorage.getItem("mizan_read_notifs");
        if (stored) {
          setReadNotifIds(JSON.parse(stored));
        }
        const cached = localStorage.getItem("mizan_user_cache_v4");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.id && parsed.role) {
            setCurrentUser(parsed);
            setActiveRole(parsed.role);
            setIsAuthenticated(true);
            setIsAuthLoading(false);
          }
        }
        const offlineRaw = localStorage.getItem("mizan_offline_data_v1");
        if (offlineRaw) {
          const offlineData = JSON.parse(offlineRaw);
          if (offlineData.santri) setSantriList(offlineData.santri);
          if (offlineData.users) setUserList(offlineData.users);
          if (offlineData.kelasList && offlineData.kelasList.length > 0) {
            setKelasList(offlineData.kelasList);
          } else if (offlineData.classList && offlineData.classList.length > 0) {
            setKelasList(offlineData.classList.map((c: string | { name: string }) => (typeof c === "string" ? c : c.name)));
          } else if (offlineData.santri && offlineData.santri.length > 0) {
            setKelasList(Array.from(new Set(offlineData.santri.map((s: { class: string }) => s.class))).sort() as string[]);
          }
          if (offlineData.classList) setClassList(offlineData.classList);
          if (offlineData.guruList) setGuruList(offlineData.guruList);
          if (offlineData.categories && Array.isArray(offlineData.categories) && offlineData.categories.length > 0) {
            setCategories(offlineData.categories);
          }
          if (offlineData.penilaianList) setPenilaianList(offlineData.penilaianList);
          if (offlineData.absensiList) setAbsensiList(offlineData.absensiList);
          if (offlineData.settings) setSettings(offlineData.settings);
        }
      } catch {
        void 0;
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const openFeedbackModal = (type: FeedbackType = "SARAN") => {
    setFeedbackInitialType(type);
    setIsFeedbackModalOpen(true);
  };

  const handleUnauthorized = () => {
    setIsAuthenticated(false);
    setCurrentUser(GUEST_USER);
    setActiveRole(null);
    try {
      localStorage.removeItem("mizan_token");
      localStorage.removeItem("mizan_user_cache_v4");
      localStorage.removeItem(STORAGE_KEY_ROLE);
      localStorage.removeItem(STORAGE_KEY_USER);
    } catch {
      void 0;
    }
    if (typeof window !== "undefined") {
      const path = window.location.pathname;
      if (!path.startsWith("/login") && !path.startsWith("/share") && path !== "/") {
        window.location.href = "/login";
      }
    }
  };

  const getAuthHeaders = useCallback((withJson = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (withJson) {
      headers["Content-Type"] = "application/json";
    }
    if (typeof window !== "undefined") {
      try {
        const token = localStorage.getItem("mizan_token") || "";
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
      } catch {
        void 0;
      }
    }
    return headers;
  }, []);

  const refreshData = async () => {
    try {
      const headers = getAuthHeaders();
      const res = await fetch("/api/data", {
        headers,
        credentials: "include"
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (res.status === 503 || data.offline) {
        throw new Error("Offline");
      }
      if (data.success) {
        setIsDbConnected(true);
        if (data.santri) setSantriList(data.santri);
        if (data.users && data.users.length > 0) {
          setUserList(data.users);
        }

        try {
          localStorage.setItem("mizan_offline_data_v1", JSON.stringify(data));
        } catch {
          void 0;
        }

        let authUser: UserProfile | null = null;
        let authRejected = false;
        try {
          const authRes = await fetch("/api/auth/me", {
            headers,
            credentials: "include"
          });
          if (authRes.ok) {
            const authData = await authRes.json();
            if (authData.authenticated && authData.user) {
              authUser = authData.user;
            } else {
              authRejected = true;
            }
          } else if (authRes.status === 401) {
            authRejected = true;
          }
        } catch {
          authRejected = false;
        }

        if (authUser) {
          setCurrentUser(authUser);
          setActiveRole(authUser.role);
          setIsAuthenticated(true);
          try {
            localStorage.setItem("mizan_user_cache_v4", JSON.stringify(authUser));
          } catch {
            void 0;
          }
        } else if (authRejected) {
          setCurrentUser(GUEST_USER);
          setActiveRole(null);
          setIsAuthenticated(false);
          try {
            localStorage.removeItem("mizan_user_cache_v4");
          } catch {
            void 0;
          }
        }
        const rawClasses = data.classList || data.classes || [];
        if (Array.isArray(rawClasses) && rawClasses.length > 0) {
          setClassList(rawClasses);
          const derivedNames = rawClasses.map((c: string | { name: string }) => (typeof c === "string" ? c : c.name));
          setKelasList(derivedNames);
        } else if (data.kelasList && data.kelasList.length > 0) {
          setKelasList(data.kelasList);
        } else if (data.santri && Array.isArray(data.santri) && data.santri.length > 0) {
          const derivedClasses = Array.from(new Set(data.santri.map((s: { class: string }) => s.class))).sort();
          setKelasList(derivedClasses as string[]);
        }
        if (data.guruList) setGuruList(data.guruList);
        if (data.categories && Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        if (data.penilaianList) setPenilaianList(data.penilaianList);
        if (data.absensiList) setAbsensiList(data.absensiList);
        if (data.settings) setSettings(data.settings);
        try {
          const fbRes = await fetch("/api/feedback", { headers, credentials: "include" });
          if (fbRes.ok) {
            const fbData = await fbRes.json();
            if (fbData.success && Array.isArray(fbData.data)) {
              setFeedbackList(fbData.data);
            }
          }
        } catch {
          void 0;
        }
        if (authUser) {
          try {
            const notifRes = await fetch("/api/notifications?all=1", { headers, credentials: "include" });
            if (notifRes.ok) {
              const notifData = await notifRes.json();
              if (notifData.success && Array.isArray(notifData.data)) {
                setNotificationList(notifData.data);
              }
            }
          } catch {
            void 0;
          }
          try {
            const catRes = await fetch("/api/categories", { headers, credentials: "include" });
            if (catRes.ok) {
              const catData = await catRes.json();
              if (catData.success && Array.isArray(catData.categories) && catData.categories.length > 0) {
                setCategories(catData.categories);
              }
            }
          } catch {
            void 0;
          }
        }
        try {
          const [tRes, kRes, pRes, sRes, cRes, keRes, nmCfgRes, nmRes] = await Promise.allSettled([
            fetch("/api/monitoring/tahfidz", { headers, credentials: "include" }),
            fetch("/api/monitoring/kesehatan", { headers, credentials: "include" }),
            fetch("/api/monitoring/perizinan", { headers, credentials: "include" }),
            fetch("/api/monitoring/sambangan", { headers, credentials: "include" }),
            fetch("/api/monitoring/catatan-musyrif", { headers, credentials: "include" }),
            fetch("/api/monitoring/keaktifan", { headers, credentials: "include" }),
            fetch("/api/monitoring/nilai-materi/config", { headers, credentials: "include" }),
            fetch("/api/monitoring/nilai-materi", { headers, credentials: "include" })
          ]);
          let snapTahfidz: TahfidzRecord[] | undefined;
          let snapKesehatan: KesehatanRecord[] | undefined;
          let snapPerizinan: PerizinanRecord[] | undefined;
          let snapSambangan: SambanganRecord[] | undefined;
          let snapCatatan: CatatanMusyrif[] | undefined;
          let snapKeaktifan: KeaktifanRecord[] | undefined;
          let snapNmCfg: NilaiMateriConfigItem[] | undefined;
          let snapNm: NilaiMateriRecord[] | undefined;
          let snapKmiAbs: KmiAbsensiRecord[] | undefined;
          let snapKmiIzin: KmiIzinSekolahRecord[] | undefined;
          let snapKmiPen: KmiPenilaianRecord[] | undefined;
          let snapKmiCat: KmiCategoryRecord[] | undefined;
          let snapKmiHol: KmiHolidayRecord[] | undefined;
          let snapKmiMapel: KmiMapelRecord[] | undefined;
          let snapKmiJadwal: KmiJadwalRecord[] | undefined;
          let snapKmiJurnal: KmiJurnalRecord[] | undefined;

          if (tRes.status === "fulfilled" && tRes.value.ok) {
            const td = await tRes.value.json();
            if (td.success && Array.isArray(td.tahfidz)) {
              setTahfidzList(td.tahfidz);
              snapTahfidz = td.tahfidz;
            }
          }
          if (kRes.status === "fulfilled" && kRes.value.ok) {
            const kd = await kRes.value.json();
            if (kd.success && Array.isArray(kd.kesehatan)) {
              setKesehatanList(kd.kesehatan);
              snapKesehatan = kd.kesehatan;
            }
          }
          if (pRes.status === "fulfilled" && pRes.value.ok) {
            const pd = await pRes.value.json();
            if (pd.success && Array.isArray(pd.perizinan)) {
              setPerizinanList(pd.perizinan);
              snapPerizinan = pd.perizinan;
            }
          }
          if (sRes.status === "fulfilled" && sRes.value.ok) {
            const sd = await sRes.value.json();
            if (sd.success && Array.isArray(sd.sambangan)) {
              setSambanganList(sd.sambangan);
              snapSambangan = sd.sambangan;
            }
          }
          if (cRes.status === "fulfilled" && cRes.value.ok) {
            const cd = await cRes.value.json();
            if (cd.success && Array.isArray(cd.catatanMusyrif)) {
              setCatatanMusyrifList(cd.catatanMusyrif);
              snapCatatan = cd.catatanMusyrif;
            }
          }
          if (keRes.status === "fulfilled" && keRes.value.ok) {
            const ked = await keRes.value.json();
            if (ked.success && Array.isArray(ked.keaktifan)) {
              setKeaktifanList(ked.keaktifan);
              snapKeaktifan = ked.keaktifan;
            }
          }
          if (nmCfgRes.status === "fulfilled" && nmCfgRes.value.ok) {
            const nmCfg = await nmCfgRes.value.json();
            if (nmCfg.success && Array.isArray(nmCfg.config)) {
              setNilaiMateriConfig(nmCfg.config);
              snapNmCfg = nmCfg.config;
            }
          }
          if (nmRes.status === "fulfilled" && nmRes.value.ok) {
            const nmData = await nmRes.value.json();
            if (nmData.success && Array.isArray(nmData.nilaiMateri)) {
              setNilaiMateriList(nmData.nilaiMateri);
              setGlobalNilaiMateriList(nmData.nilaiMateri);
              snapNm = nmData.nilaiMateri;
            }
          }
          if (authUser && authUser.role !== "SATPAM") {
            const canReadAbsensi = authUser.role !== "GURU";
            const [kaRes, kiRes, kpRes, kcRes, khRes, kmRes, kjRes, kjrRes] = await Promise.allSettled([
              canReadAbsensi ? fetchKmiAbsensi() : Promise.resolve([]),
              canReadAbsensi ? fetchKmiIzin() : Promise.resolve([]),
              fetchKmiPenilaian(),
              fetchKmiCategories(),
              fetchKmiHolidays(),
              fetchKmiMapel(),
              fetchKmiJadwal(),
              canReadAbsensi ? fetchKmiJurnal() : Promise.resolve([])
            ]);
            if (kaRes.status === "fulfilled") {
              setKmiAbsensiList(kaRes.value);
              snapKmiAbs = kaRes.value;
            }
            if (kiRes.status === "fulfilled") {
              setKmiIzinList(kiRes.value);
              snapKmiIzin = kiRes.value;
            }
            if (kpRes.status === "fulfilled") {
              setKmiPenilaianList(kpRes.value);
              snapKmiPen = kpRes.value;
            }
            if (kcRes.status === "fulfilled") {
              setKmiCategories(kcRes.value);
              snapKmiCat = kcRes.value;
            }
            if (khRes.status === "fulfilled") {
              setKmiHolidays(khRes.value);
              snapKmiHol = khRes.value;
            }
            if (kmRes.status === "fulfilled") {
              setKmiMapelList(kmRes.value);
              snapKmiMapel = kmRes.value;
            }
            if (kjRes.status === "fulfilled") {
              setKmiJadwalList(kjRes.value);
              snapKmiJadwal = kjRes.value;
            }
            if (kjrRes.status === "fulfilled") {
              setKmiJurnalList(kjrRes.value);
              snapKmiJurnal = kjrRes.value;
            }
          }

          const savedAt = await saveOfflineSnapshot("main", {
            ...data,
            ...(snapTahfidz ? { tahfidzList: snapTahfidz } : {}),
            ...(snapKesehatan ? { kesehatanList: snapKesehatan } : {}),
            ...(snapPerizinan ? { perizinanList: snapPerizinan } : {}),
            ...(snapSambangan ? { sambanganList: snapSambangan } : {}),
            ...(snapCatatan ? { catatanMusyrifList: snapCatatan } : {}),
            ...(snapKeaktifan ? { keaktifanList: snapKeaktifan } : {}),
            ...(snapNmCfg ? { nilaiMateriConfig: snapNmCfg } : {}),
            ...(snapNm ? { nilaiMateriList: snapNm } : {}),
            ...(snapKmiAbs ? { kmiAbsensiList: snapKmiAbs } : {}),
            ...(snapKmiIzin ? { kmiIzinList: snapKmiIzin } : {}),
            ...(snapKmiPen ? { kmiPenilaianList: snapKmiPen } : {}),
            ...(snapKmiCat ? { kmiCategories: snapKmiCat } : {}),
            ...(snapKmiHol ? { kmiHolidays: snapKmiHol } : {}),
            ...(snapKmiMapel ? { kmiMapelList: snapKmiMapel } : {}),
            ...(snapKmiJadwal ? { kmiJadwalList: snapKmiJadwal } : {}),
            ...(snapKmiJurnal ? { kmiJurnalList: snapKmiJurnal } : {})
          });
          setLastCacheSavedAt(savedAt);
        } catch {
          void 0;
        }
      }
    } catch {
      setIsDbConnected(false);
      try {
        const idbSnap = await loadOfflineSnapshot("main");
        if (idbSnap?.savedAt) {
          setLastCacheSavedAt(idbSnap.savedAt);
        }
        let offlineData: Record<string, unknown> | null = idbSnap?.data || null;
        if (!offlineData) {
          const offlineRaw = localStorage.getItem("mizan_offline_data_v1");
          if (offlineRaw) {
            offlineData = JSON.parse(offlineRaw);
          }
        }
        if (offlineData) {
          const od = offlineData as Record<string, any>;
          if (Array.isArray(od.santri)) setSantriList(od.santri);
          if (Array.isArray(od.users)) setUserList(od.users);
          if (Array.isArray(od.kelasList) && od.kelasList.length > 0) {
            setKelasList(od.kelasList);
          } else if (Array.isArray(od.classList) && od.classList.length > 0) {
            setKelasList(od.classList.map((c: string | { name: string }) => (typeof c === "string" ? c : c.name)));
          } else if (Array.isArray(od.santri) && od.santri.length > 0) {
            setKelasList(Array.from(new Set(od.santri.map((s: { class: string }) => s.class))).sort() as string[]);
          }
          if (Array.isArray(od.classList)) setClassList(od.classList);
          if (Array.isArray(od.guruList)) setGuruList(od.guruList);
          if (Array.isArray(od.categories) && od.categories.length > 0) {
            setCategories(od.categories);
          }
          if (Array.isArray(od.penilaianList)) setPenilaianList(od.penilaianList);
          if (Array.isArray(od.absensiList)) setAbsensiList(od.absensiList);
          if (od.settings) setSettings(od.settings);
          if (Array.isArray(od.tahfidzList)) setTahfidzList(od.tahfidzList);
          if (Array.isArray(od.kesehatanList)) setKesehatanList(od.kesehatanList);
          if (Array.isArray(od.perizinanList)) setPerizinanList(od.perizinanList);
          if (Array.isArray(od.sambanganList)) setSambanganList(od.sambanganList);
          if (Array.isArray(od.catatanMusyrifList)) setCatatanMusyrifList(od.catatanMusyrifList);
          if (Array.isArray(od.keaktifanList)) setKeaktifanList(od.keaktifanList);
          if (Array.isArray(od.nilaiMateriConfig)) setNilaiMateriConfig(od.nilaiMateriConfig);
          if (Array.isArray(od.nilaiMateriList)) {
            setNilaiMateriList(od.nilaiMateriList);
            setGlobalNilaiMateriList(od.nilaiMateriList);
          }
          if (Array.isArray(od.kmiAbsensiList)) setKmiAbsensiList(od.kmiAbsensiList);
          if (Array.isArray(od.kmiIzinList)) setKmiIzinList(od.kmiIzinList);
          if (Array.isArray(od.kmiPenilaianList)) setKmiPenilaianList(od.kmiPenilaianList);
          if (Array.isArray(od.kmiCategories)) setKmiCategories(od.kmiCategories);
          if (Array.isArray(od.kmiHolidays)) setKmiHolidays(od.kmiHolidays);
          if (Array.isArray(od.kmiMapelList)) setKmiMapelList(od.kmiMapelList);
          if (Array.isArray(od.kmiJadwalList)) setKmiJadwalList(od.kmiJadwalList);
          if (Array.isArray(od.kmiJurnalList)) setKmiJurnalList(od.kmiJurnalList);
        }
      } catch {
        void 0;
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const reloadOfflineQueue = useCallback(async () => {
    const items = await listOfflineQueue();
    setOfflineQueue(items);
    return items;
  }, []);

  const syncOfflineQueue = useCallback(async (): Promise<{ synced: number; failed: number; remaining: number }> => {
    if (syncingQueueRef.current) {
      const current = await listOfflineQueue();
      return { synced: 0, failed: 0, remaining: current.length };
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      const current = await listOfflineQueue();
      return { synced: 0, failed: 0, remaining: current.length };
    }

    syncingQueueRef.current = true;
    setIsSyncingQueue(true);
    let synced = 0;
    let failed = 0;

    try {
      const queue = await listOfflineQueue();
      const targets = queue.filter((item) => item.status === "PENDING" || item.status === "SYNCING");

      for (const item of targets) {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          break;
        }
        await updateOfflineQueueItem(item.id, { status: "SYNCING" });
        setOfflineQueue(await listOfflineQueue());

        try {
          const res = await fetch(item.endpoint, {
            method: item.method,
            headers: getAuthHeaders(true),
            credentials: "include",
            body: JSON.stringify(item.payload)
          });

          if (res.status === 401) {
            await updateOfflineQueueItem(item.id, {
              status: "PENDING",
              lastError: "Sesi login berakhir, silakan masuk kembali"
            });
            showToast("Sesi berakhir saat sinkronisasi. Silakan login kembali.", "error");
            break;
          }

          if (res.status === 503 || res.status >= 500 || res.status === 408 || res.status === 429) {
            const errJson = await res.json().catch(() => ({}));
            await updateOfflineQueueItem(item.id, {
              status: "PENDING",
              retryCount: item.retryCount + 1,
              lastError: errJson.message || errJson.error || `Server sibuk (${res.status})`
            });
            continue;
          }

          const json = await res.json().catch(() => ({}));
          if (res.ok && json.success !== false) {
            await removeOfflineQueueItem(item.id);
            synced++;
          } else {
            await updateOfflineQueueItem(item.id, {
              status: "FAILED",
              retryCount: item.retryCount + 1,
              lastError: json.message || json.error || `Ditolak server (${res.status})`
            });
            failed++;
          }
        } catch (err) {
          await updateOfflineQueueItem(item.id, {
            status: "PENDING",
            retryCount: item.retryCount + 1,
            lastError: err instanceof Error ? err.message : "Koneksi terputus"
          });
          break;
        }
      }

      const after = await listOfflineQueue();
      setOfflineQueue(after);

      if (synced > 0) {
        const nowStr = new Date().toISOString();
        setLastSyncedAt(nowStr);
        try {
          localStorage.setItem("mizan_last_sync_at", nowStr);
        } catch {
          void 0;
        }
        showToast(`${synced} data antrean offline berhasil disinkronkan`, "success");
        await refreshData();
      } else if (failed > 0) {
        showToast(`${failed} item antrean gagal disinkronkan. Cek halaman Sinkronisasi.`, "error");
      }

      return { synced, failed, remaining: after.length };
    } finally {
      syncingQueueRef.current = false;
      setIsSyncingQueue(false);
    }
  }, [getAuthHeaders]);

  const retryOfflineItem = useCallback(async (id: string) => {
    await updateOfflineQueueItem(id, { status: "PENDING", lastError: "" });
    await reloadOfflineQueue();
    await syncOfflineQueue();
  }, [reloadOfflineQueue, syncOfflineQueue]);

  const removeOfflineItem = useCallback(async (id: string) => {
    await removeOfflineQueueItem(id);
    await reloadOfflineQueue();
    showToast("Item dihapus dari antrean offline", "info");
  }, [reloadOfflineQueue]);

  const clearFailedOfflineItems = useCallback(async () => {
    await clearOfflineQueue("FAILED");
    await reloadOfflineQueue();
    showToast("Antrean gagal telah dibersihkan", "info");
  }, [reloadOfflineQueue]);

  const clearAllOfflineItems = useCallback(async () => {
    await clearOfflineQueue();
    await reloadOfflineQueue();
    showToast("Seluruh antrean offline dibersihkan", "info");
  }, [reloadOfflineQueue]);

  const warmOfflineCache = useCallback(async (customRoutes?: string[]) => {
    const defaultRoutes = customRoutes && customRoutes.length > 0
      ? customRoutes
      : [
          "/sinkronisasi",
          ...(activeRole === "SUPER_ADMIN"
            ? ["/admin/dashboard", "/admin/analitik", "/admin/santri", "/admin/absensi", "/bk/absen", "/bk/penilaian", "/kmi/dashboard", "/kmi/analitik", "/kmi/absen"]
            : activeRole === "PENGASUHAN"
            ? ["/bk/dashboard", "/bk/analitik", "/bk/absen", "/bk/penilaian", "/bk/santri", "/bk/tahfidz", "/bk/kesehatan", "/bk/keaktifan"]
            : activeRole === "KMI"
            ? ["/kmi/dashboard", "/kmi/analitik", "/kmi/absen", "/kmi/penilaian", "/kmi/santri", "/kmi/rekap"]
            : activeRole === "GURU"
            ? ["/guru/dashboard", "/guru/analitik", "/guru/santri", "/guru/input-penilaian", "/guru/riwayat", "/bk/keaktifan", "/kmi/penilaian"]
            : activeRole === "SATPAM"
            ? ["/satpam"]
            : ["/ortu/dashboard"])
        ];
    const ok = await requestWarmCacheRoutes(defaultRoutes);
    await refreshData();
    if (ok) {
      showToast(`Cache offline diperbarui (${defaultRoutes.length} halaman siap luar jaringan)`, "success");
    }
    return ok;
  }, [activeRole]);

  const pendingSyncCount = useMemo(
    () => offlineQueue.filter((i) => i.status === "PENDING" || i.status === "SYNCING").length,
    [offlineQueue]
  );

  const failedSyncCount = useMemo(
    () => offlineQueue.filter((i) => i.status === "FAILED").length,
    [offlineQueue]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    try {
      const savedSync = localStorage.getItem("mizan_last_sync_at");
      if (savedSync) setLastSyncedAt(savedSync);
    } catch {
      void 0;
    }
    void reloadOfflineQueue();
    void loadOfflineSnapshot("main").then((snap) => {
      if (snap?.savedAt) setLastCacheSavedAt(snap.savedAt);
    });

    const handleOnline = () => {
      setIsOnline(true);
      showToast("Koneksi kembali online • memeriksa antrean sinkronisasi...", "info");
      void syncOfflineQueue();
      void refreshData();
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast("Mode Offline aktif • input data akan disimpan ke antrean lokal", "info");
    };
    const handleSwTrigger = () => {
      void syncOfflineQueue();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("mizan-trigger-offline-sync", handleSwTrigger);
    const unsubQueue = subscribeOfflineQueueUpdates(() => {
      void reloadOfflineQueue();
    });

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("mizan-trigger-offline-sync", handleSwTrigger);
      unsubQueue();
    };
  }, [reloadOfflineQueue, syncOfflineQueue]);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void refreshData();
    }, 0);
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        if (typeof window !== "undefined") {
          const path = window.location.pathname;
          if (path.startsWith("/login") || path.startsWith("/share")) {
            return;
          }
        }
        refreshData();
      }
    }, 30000);
    const handleVisibility = () => {
      if (!document.hidden) {
        if (typeof window !== "undefined") {
          const path = window.location.pathname;
          if (path.startsWith("/login") || path.startsWith("/share")) {
            return;
          }
        }
        refreshData();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || typeof window === "undefined") return;
    const tok = localStorage.getItem("mizan_token") || "";
    if (!tok) return;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(tok)}`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (typeof msg?.channel === "string" && msg.channel.startsWith("kmi:")) {
            void refreshData();
          }
        } catch {
          void 0;
        }
      };
    } catch {
      ws = null;
    }
    return () => {
      if (ws && ws.readyState < WebSocket.CLOSING) {
        ws.close();
      }
    };
  }, [isAuthenticated]);

  const accessibleSantriList = useMemo(() => {
    if (activeRole === "SUPER_ADMIN" || currentUser?.role === "SUPER_ADMIN") return santriList;
    if (currentUser?.gender === "Putra") {
      return santriList.filter((s) => s.gender === "Putra");
    }
    if (currentUser?.gender === "Putri") {
      return santriList.filter((s) => s.gender === "Putri");
    }
    if (!isAuthenticated || !currentUser?.id) return [];
    return santriList;
  }, [activeRole, currentUser, isAuthenticated, santriList]);

  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    const id = "toast-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loginUser = (user: UserProfile, token?: string) => {
    setCurrentUser(user);
    setActiveRole(user.role);
    setIsAuthenticated(true);
    setIsAuthLoading(false);
    try {
      if (token) {
        localStorage.setItem("mizan_token", token);
      }
      localStorage.setItem(STORAGE_KEY_ROLE, user.role);
      localStorage.setItem(STORAGE_KEY_USER, user.id);
      localStorage.setItem("mizan_user_cache_v4", JSON.stringify(user));
      document.cookie = `mizan_auth=${user.role}; path=/; max-age=86400; SameSite=Lax`;
      void refreshData();
    } catch {
      void 0;
    }
    showToast(`Selamat datang, ${user.name}`, "success");
  };

  const logoutUser = () => {
    try {
      fetch("/api/auth/logout", {
        method: "POST",
        headers: getAuthHeaders(false),
        credentials: "include"
      }).catch(() => void 0);
    } catch {
      void 0;
    }
    try {
      localStorage.removeItem("mizan_token");
    } catch {
      void 0;
    }
    setCurrentUser(GUEST_USER);
    setActiveRole(null);
    setIsAuthenticated(false);
    try {
      localStorage.removeItem(STORAGE_KEY_ROLE);
      localStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem("mizan_user_cache_v4");
      sessionStorage.removeItem("mizan_entered_app");
      document.cookie = "mizan_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax";
      document.cookie = "mizan_auth=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax";
      document.cookie = "mizan_uid=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax";
    } catch {
      void 0;
    }
    showToast("Anda telah keluar dari aplikasi.", "info");
    if (typeof window !== "undefined") {
      window.location.href = "/logout";
    }
  };

  const updateUserAvatar = (newUrl: string) => {
    if (!currentUser.id) return;
    setCurrentUser((prev) => ({
      ...prev,
      avatarUrl: newUrl
    }));
    setUserList((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, avatarUrl: newUrl } : u))
    );
  };

  const switchRole = (role: Role, userId?: string) => {
    let target = userList.find((u) => u.role === role);
    if (userId) {
      const match = userList.find((u) => u.id === userId);
      if (match) target = match;
    }
    if (target) {
      loginUser(target);
    }
  };

  const getSantri = (id: string) => {
    return santriList.find((s) => s.id === id);
  };

  const updateSantriScoreLocally = (id: string, delta: number) => {
    setSantriList((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const maxVal = settings.maxScore || 100;
        const newScore = Math.max(0, Math.min(maxVal, Number((s.currentScore + delta).toFixed(3))));
        const disc = getSantriDisciplineStatus(newScore, settings);
        return {
          ...s,
          currentScore: newScore,
          status: disc.status
        };
      })
    );
  };

  const submitSanggahan = async (penilaianId: string, reason: string) => {
    try {
      const res = await fetch("/api/penilaian", {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ id: penilaianId, action: "sanggah", reason })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast("Sanggahan berhasil diajukan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal mengajukan sanggahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch {
      showToast("Terjadi kendala jaringan", "error");
      return { success: false, message: "Kendala jaringan" };
    }
  };

  const resolveSanggahan = async (penilaianId: string, decision: "TERIMA" | "TOLAK", staffName?: string, notes?: string) => {
    try {
      const res = await fetch("/api/penilaian", {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ id: penilaianId, action: "resolve_sanggahan", decision, staffName: staffName || currentUser.name, notes })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(decision === "TERIMA" ? "Sanggahan diterima, poin dipulihkan" : "Sanggahan ditolak, sanksi disahkan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memproses sanggahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch {
      showToast("Terjadi kendala jaringan", "error");
      return { success: false, message: "Kendala jaringan" };
    }
  };

  const addPenilaian = async (
    record: Omit<PenilaianRecord, "id" | "createdAt" | "dateKey"> & { createdAt?: string; dateKey?: string }
  ): Promise<{ success: boolean; message: string }> => {
    const id = "pen-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6);
    const now = new Date();
    const isoString = record.createdAt || now.toISOString();
    const dateObj = new Date(isoString);
    const validDate = isNaN(dateObj.getTime()) ? now : dateObj;
    const formattedDisplay = formatWIBDateTime(validDate, true);
    const dateKey = record.dateKey || getWIBDate(validDate);

    const newRecord: PenilaianRecord = {
      ...record,
      id,
      createdAt: formattedDisplay,
      dateKey,
      date: formatWIBDate(validDate, "long"),
      rawCreatedAt: isoString
    };

    setPenilaianList((prev) => [newRecord, ...prev]);
    updateSantriScoreLocally(record.santriId, record.score);

    setGuruList((prev) =>
      prev.map((g) => {
        if (g.name === record.guruName) {
          return {
            ...g,
            reportCountToday: g.reportCountToday + 1,
            status: "Sudah Lapor" as StatusGuru
          };
        }
        return g;
      })
    );

    const bodyPayload: Record<string, unknown> = {
      ...record,
      id,
      createdAt: isoString,
      dateKey
    };

    const enqueuePenilaian = async () => {
      await enqueueOfflineMutation({
        clientId: id,
        category: "PENILAIAN",
        label: `${record.type === "HASANAH" ? "Hasanah" : "Sayyi'ah"} • ${record.santriName} (${record.unsurName})`,
        endpoint: "/api/penilaian",
        method: "POST",
        payload: bodyPayload,
        actorName: currentUser?.name || record.guruName,
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Disimpan di antrean offline • akan otomatis terkirim saat online";
      showToast(msg, "info");
      return { success: true, message: msg };
    };

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueuePenilaian();
    }

    try {
      const res = await fetch("/api/penilaian", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(bodyPayload)
      });
      if (res.status === 503) {
        return enqueuePenilaian();
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const msg = data.message || "Catatan penilaian berhasil disimpan";
        showToast(msg, "success");
        await refreshData();
        return { success: true, message: msg };
      }
      const errMsg = data.message || "Gagal menyimpan penilaian";
      showToast(errMsg, "error");
      await refreshData();
      return { success: false, message: errMsg };
    } catch (err) {
      if (isOfflineNetworkFailure(err)) {
        return enqueuePenilaian();
      }
      const errMsg = "Gagal menyimpan penilaian ke server";
      showToast(errMsg, "error");
      await refreshData();
      return { success: false, message: errMsg };
    }
  };

  const updatePenilaian = async (
    id: string,
    payload: Partial<PenilaianRecord>
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/penilaian", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ ...payload, action: "edit", id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Penilaian berhasil diperbarui", "success");
        return { success: true, message: data.message || "Penilaian berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui penilaian";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const deletePenilaian = (id: string) => {
    const item = penilaianList.find((p) => p.id === id);
    if (!item) return;

    setPenilaianList((prev) => prev.filter((p) => p.id !== id));
    updateSantriScoreLocally(item.santriId, -item.score);

    fetch(`/api/penilaian?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: getAuthHeaders(false),
      credentials: "include"
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast("Penilaian dihapus", "info");
        } else {
          showToast(data.message || "Gagal menghapus penilaian", "error");
        }
        await refreshData();
      })
      .catch(async () => {
        showToast("Gagal menghapus penilaian", "error");
        await refreshData();
      });
  };

  const deletePenilaianBulk = async (ids: string[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/penilaian?ids=${encodeURIComponent(ids.join(","))}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Penilaian dihapus", "info");
        return { success: true, message: data.message || "Penilaian dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus penilaian";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const batchAddAbsensi = async (
    records: Omit<AbsensiRecord, "id" | "createdAt">[],
    proofUrl?: string
  ): Promise<{ success: boolean; message: string; queued?: boolean }> => {
    const timestamp = getWIBTime();
    const newItems: AbsensiRecord[] = records.map((r, idx) => ({
      ...r,
      ...(proofUrl ? { proofUrl } : {}),
      id: `abs-${Date.now()}-${idx}`,
      createdAt: `Hari ini, ${timestamp} WIB`
    }));

    setAbsensiList((prev) => [...newItems, ...prev]);

    records.forEach((r) => {
      if (r.scoreImpact !== 0) {
        updateSantriScoreLocally(r.santriId, r.scoreImpact);
      }
      setSantriList((prev) =>
        prev.map((s) => {
          if (s.id !== r.santriId) return s;
          return {
            ...s,
            totalHadir: (s.totalHadir || 0) + (r.status === "Hadir" ? 1 : 0),
            totalAlpa: (s.totalAlpa || 0) + (r.status === "Alpa" ? 1 : 0)
          };
        })
      );
    });

    const firstRec = records[0];
    const bodyPayload: Record<string, unknown> = { records, ...(proofUrl ? { proofUrl } : {}) };

    const enqueueAbsensi = async () => {
      await enqueueOfflineMutation({
        category: "ABSENSI_SHOLAT",
        label: `Absensi Sholat ${firstRec?.waktuSholat || "Sholat"} Kelas ${firstRec?.santriClass || "-"} (${records.length} santri, ${firstRec?.date || getWIBDate()})`,
        endpoint: "/api/absensi",
        method: "POST",
        payload: bodyPayload,
        actorName: currentUser?.name || firstRec?.guruName || "Petugas",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = `Absensi ${records.length} santri disimpan di antrean offline`;
      showToast(msg, "info");
      return { success: true, message: msg, queued: true };
    };

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueAbsensi();
    }

    try {
      const res = await fetch("/api/absensi", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(bodyPayload)
      });
      if (res.status === 503) {
        return enqueueAbsensi();
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const msg = `Absensi ${records.length} santri disimpan`;
        showToast(msg, "success");
        await refreshData();
        return { success: true, message: msg };
      }
      const errMsg = data.message || "Gagal menyimpan absensi";
      showToast(errMsg, "error");
      await refreshData();
      return { success: false, message: errMsg };
    } catch (err) {
      if (isOfflineNetworkFailure(err)) {
        return enqueueAbsensi();
      }
      const errMsg = "Gagal menyimpan absensi ke server";
      showToast(errMsg, "error");
      await refreshData();
      return { success: false, message: errMsg };
    }
  };

  const updateAbsensi = async (id: string, status: StatusAbsensi, notes?: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/absensi", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ id, status, notes })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast("Status absensi diperbarui", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memperbarui absensi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteAbsensi = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/absensi?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast("Data absensi dihapus", "info");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus absensi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteAbsensiBulk = async (ids: string[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/absensi?ids=${encodeURIComponent(ids.join(","))}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Data absensi dihapus", "info");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus absensi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addSantri = async (santriData: Partial<Santri>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/santri", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(santriData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Santri berhasil ditambahkan", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menambah santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const importSantriBatch = async (batch: Array<Partial<Santri>>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/santri", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(batch)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Data santri berhasil diimpor", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal mengimpor data santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateSantri = async (id: string, santriData: Partial<Santri>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/santri", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ id, ...santriData })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Data santri diperbarui", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memperbarui santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteSantri = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/santri?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Santri berhasil dihapus", "info");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteSantriBulk = async (ids: string[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/santri?ids=${encodeURIComponent(ids.join(","))}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Santri berhasil dihapus", "info");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addClass = async (
    newClass: string,
    gender: "Putra" | "Putri" = "Putra",
    waliKelas = "",
    guruId = "",
    pendampingWali = "",
    pendampingId = "",
    asistenWali: string[] = []
  ): Promise<{ success: boolean; message: string }> => {
    const clean = newClass.trim().toUpperCase();
    if (!clean) return { success: false, message: "Nama kelas wajib diisi." };
    if (kelasList.includes(clean)) {
      showToast("Kelas sudah ada", "error");
      return { success: false, message: "Kelas sudah ada." };
    }

    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ name: clean, gender, waliKelas, guruId, pendampingWali, pendampingId, asistenWali })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(`Kelas ${clean} berhasil ditambahkan`, "success");
        return { success: true, message: data.message || `Kelas ${clean} berhasil ditambahkan.` };
      }
      const errMsg = data.message || "Gagal menambahkan kelas";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateClass = async (
    name: string,
    data: {
      newName?: string;
      gender?: "Putra" | "Putri";
      waliKelas?: string;
      guruId?: string;
      pendampingWali?: string;
      pendampingId?: string;
      asistenWali?: string[];
    }
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/classes", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ name, ...data })
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        await refreshData();
        showToast(resData.message || "Kelas berhasil diperbarui", "success");
        return { success: true, message: resData.message };
      }
      const errMsg = resData.message || "Gagal memperbarui kelas";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const removeClass = (className: string) => {
    const prevKelas = kelasList;
    const prevClasses = classList;
    setKelasList((prev) => prev.filter((c) => c !== className));
    setClassList((prev) => prev.filter((c) => c.name !== className));

    fetch(`/api/classes?name=${encodeURIComponent(className)}`, {
      method: "DELETE",
      headers: getAuthHeaders(false),
      credentials: "include"
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast(`Kelas ${className} dihapus`, "info");
          await refreshData();
        } else {
          setKelasList(prevKelas);
          setClassList(prevClasses);
          showToast(data.message || "Gagal menghapus kelas", "error");
        }
      })
      .catch(() => {
        setKelasList(prevKelas);
        setClassList(prevClasses);
        showToast("Gagal menghapus kelas", "error");
      });
  };

  const removeClassBulk = async (classNames: string[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/classes", {
        method: "DELETE",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ names: classNames })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || `${classNames.length} kelas dihapus`, "info");
        return { success: true, message: data.message || "Berhasil dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus kelas";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus kelas";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const setGuruStatus = (guruId: string, status: StatusGuru) => {
    const prevGuru = guruList;
    setGuruList((prev) => prev.map((g) => (g.id === guruId ? { ...g, status } : g)));
    fetch("/api/data", {
      method: "PATCH",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: JSON.stringify({ id: guruId, status })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          setGuruList(prevGuru);
          showToast(data.message || "Gagal memperbarui status guru", "error");
        }
      })
      .catch(() => {
        setGuruList(prevGuru);
        showToast("Gagal memperbarui status guru", "error");
      });
  };

  const updateSettings = async (
    newSettings: Partial<AppSettings>,
    options?: { applyToSantri?: boolean; applyToIndicators?: boolean }
  ): Promise<{ success: boolean; message: string }> => {
    const prevSettings = settings;
    const merged = { ...settings, ...newSettings };
    setSettings(merged);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({
          settings: merged,
          applyToSantri: options?.applyToSantri || false,
          applyToIndicators: options?.applyToIndicators || false
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast("Pengaturan berhasil disimpan", "success");
        return { success: true, message: data.message || "Pengaturan berhasil disimpan" };
      }
      setSettings(prevSettings);
      const errMsg = data.message || "Gagal menyimpan pengaturan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      setSettings(prevSettings);
      const errMsg = err instanceof Error ? err.message : "Gagal menyimpan pengaturan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const saveOfflineCategories = (updatedCats: Kategori[]) => {
    try {
      const raw = localStorage.getItem("mizan_offline_data_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.categories = updatedCats;
        localStorage.setItem("mizan_offline_data_v1", JSON.stringify(parsed));
      }
    } catch {
      void 0;
    }
  };

  const addIndikatorToUnsur = (unsurId: string, ind: Omit<Indikator, "id">) => {
    const id = "ind-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7);
    const newIndikator: Indikator = { ...ind, id };
    const prevCategories = categories;
    setCategories((prev) => {
      const next = prev.map((cat) => ({
        ...cat,
        unsurs: cat.unsurs.map((uns) => {
          if (uns.id === unsurId) {
            return { ...uns, indicators: [...uns.indicators, newIndikator] };
          }
          return uns;
        })
      }));
      saveOfflineCategories(next);
      return next;
    });

    fetch("/api/categories/indicator", {
      method: "POST",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: JSON.stringify({ id, unsurId, ...ind })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast("Indikator ditambahkan", "success");
        } else {
          setCategories(prevCategories);
          saveOfflineCategories(prevCategories);
          showToast(data.message || "Gagal menambahkan indikator", "error");
        }
      })
      .catch(() => {
        setCategories(prevCategories);
        saveOfflineCategories(prevCategories);
        showToast("Gagal menambahkan indikator", "error");
      });
  };

  const updateIndikatorItem = (indId: string, updated: Partial<Indikator>) => {
    const prevCategories = categories;
    setCategories((prev) => {
      const next = prev.map((cat) => ({
        ...cat,
        unsurs: cat.unsurs.map((uns) => ({
          ...uns,
          indicators: uns.indicators.map((ind) =>
            ind.id === indId ? { ...ind, ...updated } : ind
          )
        }))
      }));
      saveOfflineCategories(next);
      return next;
    });

    fetch("/api/categories/indicator", {
      method: "PUT",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: JSON.stringify({ id: indId, ...updated })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast("Indikator diperbarui", "success");
        } else {
          setCategories(prevCategories);
          saveOfflineCategories(prevCategories);
          showToast(data.message || "Gagal memperbarui indikator", "error");
        }
      })
      .catch(() => {
        setCategories(prevCategories);
        saveOfflineCategories(prevCategories);
        showToast("Gagal memperbarui indikator", "error");
      });
  };

  const deleteIndikatorItem = (indId: string) => {
    const prevCategories = categories;
    setCategories((prev) => {
      const next = prev.map((cat) => ({
        ...cat,
        unsurs: cat.unsurs.map((uns) => ({
          ...uns,
          indicators: uns.indicators.filter((ind) => ind.id !== indId)
        }))
      }));
      saveOfflineCategories(next);
      return next;
    });

    fetch(`/api/categories/indicator/${encodeURIComponent(indId)}`, {
      method: "DELETE",
      headers: getAuthHeaders(false),
      credentials: "include"
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast("Indikator dihapus", "info");
        } else {
          setCategories(prevCategories);
          saveOfflineCategories(prevCategories);
          showToast(data.message || "Gagal menghapus indikator", "error");
        }
      })
      .catch(() => {
        setCategories(prevCategories);
        saveOfflineCategories(prevCategories);
        showToast("Gagal menghapus indikator", "error");
      });
  };

  const addCategory = (code: string, name: string) => {
    const prevCategories = categories;
    const newCat: Kategori = {
      code,
      name,
      unsurs: []
    };
    setCategories((prev) => {
      const next = [...prev, newCat];
      saveOfflineCategories(next);
      return next;
    });
    fetch("/api/categories", {
      method: "POST",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: JSON.stringify({ code, name })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast(`Kategori ${name} ditambahkan`, "success");
          await refreshData();
        } else {
          setCategories(prevCategories);
          saveOfflineCategories(prevCategories);
          showToast(data.message || "Gagal menambahkan kategori", "error");
        }
      })
      .catch(() => {
        setCategories(prevCategories);
        saveOfflineCategories(prevCategories);
        showToast("Gagal menambahkan kategori", "error");
      });
  };

  const updateCategory = async (
    oldCode: string,
    code: string,
    name: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/categories", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ oldCode, code, name })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Kategori berhasil diperbarui", "success");
        return { success: true, message: data.message || "Kategori berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui kategori";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const deleteCategory = async (code: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(code)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Kategori berhasil dihapus", "info");
        return { success: true, message: data.message || "Kategori berhasil dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus kategori";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const addUnsurToCategory = async (
    categoryName: string,
    unsurName: string,
    type: IndikatorType = "HASANAH"
  ): Promise<{ success: boolean; message: string }> => {
    const id = "unsur-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7);
    const newUnsur: Unsur = {
      id,
      name: unsurName,
      type,
      indicators: []
    };
    const prevCategories = categories;
    setCategories((prev) => {
      const next = prev.map((cat) =>
        cat.name === categoryName
          ? { ...cat, unsurs: [...cat.unsurs, newUnsur] }
          : cat
      );
      saveOfflineCategories(next);
      return next;
    });

    try {
      const res = await fetch("/api/categories/unsur", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ id: newUnsur.id, categoryName, name: unsurName, type })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const serverId = data.data?.id || newUnsur.id;
        if (serverId !== newUnsur.id) {
          setCategories((prev) => {
            const next = prev.map((cat) =>
              cat.name === categoryName
                ? {
                    ...cat,
                    unsurs: cat.unsurs.map((u) => (u.id === newUnsur.id ? { ...u, id: serverId } : u))
                  }
                : cat
            );
            saveOfflineCategories(next);
            return next;
          });
        }
        showToast(`Unsur ${unsurName} ditambahkan`, "success");
        return { success: true, message: data.message || `Unsur ${unsurName} ditambahkan` };
      }
      setCategories(prevCategories);
      saveOfflineCategories(prevCategories);
      const errMsg = data.message || "Gagal menambahkan unsur";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      setCategories(prevCategories);
      saveOfflineCategories(prevCategories);
      const errMsg = err instanceof Error ? err.message : "Terjadi kendala jaringan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const updateUnsur = async (
    id: string,
    categoryName: string,
    name: string,
    type?: IndikatorType
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/categories/unsur", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ id, categoryName, name, ...(type ? { type } : {}) })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Unsur berhasil diperbarui", "success");
        return { success: true, message: data.message || "Unsur berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui unsur";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const deleteUnsur = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/categories/unsur/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Unsur berhasil dihapus", "info");
        return { success: true, message: data.message || "Unsur berhasil dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus unsur";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const addUser = async (userData: Partial<UserProfile> & { password?: string }): Promise<{ success: boolean; message: string; id?: string }> => {
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(userData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Pengguna berhasil dibuat", "success");
        return { success: true, message: data.message, id: data.data?.id };
      }
      const errMsg = data.message || "Gagal membuat pengguna";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateUser = async (id: string, data: Partial<UserProfile> & { password?: string }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/users", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ id, ...data })
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        await refreshData();
        showToast(resData.message || "Pengguna berhasil diperbarui", "success");
        return { success: true, message: resData.message };
      }
      const errMsg = resData.message || "Gagal memperbarui pengguna";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteUser = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/users?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        await refreshData();
        showToast(resData.message || "Pengguna dihapus", "info");
        return { success: true, message: resData.message };
      }
      const errMsg = resData.message || "Gagal menghapus pengguna";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addFeedback = async (data: Omit<FeedbackRecord, "id" | "createdAt" | "status">): Promise<{ success: boolean; data?: FeedbackRecord; message: string }> => {
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(data)
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success && resData.data) {
        setFeedbackList((prev) => [resData.data, ...prev]);
        showToast(resData.message || "Terkirim", "success");
        return { success: true, data: resData.data, message: resData.message || "Terkirim" };
      }
      const errMsg = resData.message || "Gagal mengirim masukan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kendala jaringan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const updateFeedbackStatus = async (
    id: string,
    status: FeedbackStatus,
    adminNotes?: string,
    aiAnalysis?: AIAnalysisResult,
    customPrompt?: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/feedback", {
        method: "PATCH",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({
          id,
          status,
          ...(adminNotes !== undefined ? { adminNotes } : {}),
          ...(aiAnalysis !== undefined ? { aiAnalysis } : {}),
          ...(customPrompt !== undefined ? { customPrompt } : {})
        })
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        setFeedbackList((prev) =>
          prev.map((f) =>
            f.id === id
              ? {
                  ...f,
                  status: status || f.status,
                  ...(adminNotes !== undefined ? { adminNotes } : {}),
                  ...(aiAnalysis !== undefined ? { aiAnalysis } : {}),
                  ...(customPrompt !== undefined ? { customPrompt } : {}),
                  updatedAt: formatWIBDateTime(new Date())
                }
              : f
          )
        );
        showToast(resData.message || "Diperbarui", "success");
        return { success: true, message: resData.message || "Diperbarui" };
      }
      const errMsg = resData.message || "Gagal memperbarui feedback";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kendala jaringan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const deleteFeedback = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/feedback?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        setFeedbackList((prev) => prev.filter((f) => f.id !== id));
        showToast(resData.message || "Dihapus", "success");
        return { success: true, message: resData.message || "Dihapus" };
      }
      const errMsg = resData.message || "Gagal menghapus feedback";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Terjadi kendala jaringan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    }
  };

  const deleteUserBulk = async (ids: string[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/users?ids=${encodeURIComponent(ids.join(","))}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const resData = await res.json().catch(() => ({}));
      if (res.ok && resData.success) {
        await refreshData();
        showToast(resData.message || "Pengguna dihapus", "info");
        return { success: true, message: resData.message };
      }
      const errMsg = resData.message || "Gagal menghapus pengguna";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const markNotificationAsRead = (id: string) => {
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem("mizan_read_notifs", JSON.stringify(next));
      } catch {
        void 0;
      }
      return next;
    });
  };

  const markAllNotificationsAsRead = () => {
    const allIds = notificationList.map((n) => n.id);
    setReadNotifIds(allIds);
    try {
      localStorage.setItem("mizan_read_notifs", JSON.stringify(allIds));
    } catch {
      void 0;
    }
  };

  const addNotification = async (item: Omit<MizanNotification, "id" | "createdAt">): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(item)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (data.data) {
          setNotificationList((prev) => [data.data, ...prev.filter((n) => n.id !== data.data.id)]);
        } else {
          await refreshData();
        }
        showToast(data.message || "Notifikasi berhasil ditambahkan", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menambah notifikasi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateNotification = async (id: string, updates: Partial<MizanNotification>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ id, ...updates })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNotificationList((prev) =>
          prev.map((n) => (n.id === id ? { ...n, ...updates } : n))
        );
        showToast(data.message || "Notifikasi berhasil diperbarui", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memperbarui notifikasi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteNotification = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNotificationList((prev) => prev.filter((n) => n.id !== id));
        showToast(data.message || "Notifikasi dihapus", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus notifikasi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const toggleNotificationActive = async (id: string, currentActive: boolean): Promise<{ success: boolean; message: string }> => {
    const nextActive = !currentActive;
    return updateNotification(id, { isActive: nextActive });
  };

  const addTahfidz = async (payload: Omit<TahfidzRecord, "id" | "createdAt">): Promise<{ success: boolean; message: string }> => {
    const clientId = `thf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const bodyPayload: Record<string, unknown> = { ...payload, id: clientId };
    const enqueueTahfidz = async () => {
      setTahfidzList((prev) => [{ ...payload, id: clientId, createdAt: formatWIBDateTime(new Date()) }, ...prev]);
      await enqueueOfflineMutation({
        clientId,
        category: "TAHFIDZ",
        label: `Tahfidz • ${payload.santriName} (${payload.surahName} Juz ${payload.juz})`,
        endpoint: "/api/monitoring/tahfidz",
        method: "POST",
        payload: bodyPayload,
        actorName: currentUser?.name || payload.ustadzName || "Ustadz",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Setoran tahfidz disimpan di antrean offline";
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueTahfidz();
    }
    try {
      const res = await fetch("/api/monitoring/tahfidz", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(bodyPayload)
      });
      if (res.status === 503) return enqueueTahfidz();
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Setoran tahfidz berhasil disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal mencatat tahfidz";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      if (isOfflineNetworkFailure(e)) return enqueueTahfidz();
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateTahfidz = async (id: string, payload: Partial<TahfidzRecord>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/tahfidz", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ ...payload, id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setTahfidzList((prev) => prev.map((item) => (item.id === id ? { ...item, ...payload } : item)));
        await refreshData();
        showToast(data.message || "Catatan tahfidz berhasil diperbarui", "success");
        return { success: true, message: data.message || "Catatan tahfidz berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui catatan tahfidz";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteTahfidz = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/tahfidz?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setTahfidzList((prev) => prev.filter((t) => t.id !== id));
        showToast("Catatan tahfidz dihapus", "success");
        return { success: true, message: data.message || "Catatan tahfidz dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus catatan tahfidz";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteTahfidzBulk = async (ids: string[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/tahfidz?ids=${encodeURIComponent(ids.join(","))}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setTahfidzList((prev) => prev.filter((t) => !ids.includes(t.id)));
        showToast(data.message || `${ids.length} catatan tahfidz dihapus`, "info");
        return { success: true, message: data.message || "Dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus catatan tahfidz";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Gagal menghapus";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addKesehatan = async (payload: Omit<KesehatanRecord, "id" | "createdAt">): Promise<{ success: boolean; message: string }> => {
    const clientId = `med-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const bodyPayload: Record<string, unknown> = { ...payload, id: clientId };
    const enqueueKesehatan = async () => {
      setKesehatanList((prev) => [{ ...payload, id: clientId, createdAt: formatWIBDateTime(new Date()) }, ...prev]);
      await enqueueOfflineMutation({
        clientId,
        category: "KESEHATAN",
        label: `Poskestren • ${payload.santriName} (${payload.keluhan})`,
        endpoint: "/api/monitoring/kesehatan",
        method: "POST",
        payload: bodyPayload,
        actorName: currentUser?.name || payload.petugasNama || "Petugas",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Rekam poskestren disimpan di antrean offline";
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueKesehatan();
    }
    try {
      const res = await fetch("/api/monitoring/kesehatan", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(bodyPayload)
      });
      if (res.status === 503) return enqueueKesehatan();
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Rekam poskestren berhasil disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal mencatat poskestren";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      if (isOfflineNetworkFailure(e)) return enqueueKesehatan();
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateKesehatan = async (id: string, payload: Partial<KesehatanRecord>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/kesehatan", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ ...payload, id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Catatan poskestren berhasil diperbarui", "success");
        return { success: true, message: data.message || "Catatan poskestren berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui catatan poskestren";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteKesehatan = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/kesehatan?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setKesehatanList((prev) => prev.filter((k) => k.id !== id));
        await refreshData();
        showToast("Catatan poskestren dihapus", "success");
        return { success: true, message: data.message || "Catatan poskestren dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus catatan poskestren";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Terjadi kesalahan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addPerizinan = async (payload: Omit<PerizinanRecord, "id" | "createdAt" | "qrCodeToken" | "status"> & { bypassLock?: boolean }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/perizinan", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Izin berhasil diajukan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal mengajukan izin";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updatePerizinanSettings = async (payload: {
    izinGlobalLockActive: boolean;
    izinGlobalLockUntil: string;
    izinGlobalLockReason: string;
    izinGlobalLockScope: string;
    izinFrequentLimit: number;
  }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/perizinan/settings", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSettings((prev) => ({
          ...prev,
          izinGlobalLockActive: payload.izinGlobalLockActive,
          izinGlobalLockUntil: payload.izinGlobalLockUntil,
          izinGlobalLockReason: payload.izinGlobalLockReason,
          izinGlobalLockScope: payload.izinGlobalLockScope,
          izinFrequentLimit: payload.izinFrequentLimit
        }));
        await refreshData();
        showToast(data.message || "Pengaturan izin diperbarui", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menyimpan pengaturan izin";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateSantriIzinLock = async (payload: {
    santriId: string;
    izinLockedUntil: string;
    izinLockReason: string;
  }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/perizinan/santri-lock", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await refreshData();
        showToast(data.message || "Status kunci izin santri diperbarui", "success");
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memperbarui kunci izin santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updatePerizinan = async (payload: Partial<PerizinanRecord> & { id: string }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/perizinan", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Perizinan berhasil diperbarui", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memperbarui perizinan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deletePerizinan = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/perizinan?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Perizinan berhasil dihapus", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus perizinan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const approvePerizinan = async (id: string, status: "DISETUJUI" | "DITOLAK"): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/perizinan/approve", {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ id, status })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Status izin diperbarui", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memproses izin";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const verifyGatePass = async (token: string, action: "KELUAR" | "KEMBALI"): Promise<{ success: boolean; data?: PerizinanRecord; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/perizinan/verify", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ token, action })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Verifikasi gerbang berhasil", "success");
        await refreshData();
        return { success: true, data: data.data, message: data.message };
      }
      const errMsg = data.message || "Verifikasi gerbang gagal";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addSambangan = async (payload: Omit<SambanganRecord, "id" | "createdAt" | "status">): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/sambangan", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Jadwal mudif / kunjungan berhasil disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menjadwalkan mudif / kunjungan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateSambangan = async (id: string, payload: Partial<SambanganRecord>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/sambangan", {
        method: "PUT",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ ...payload, id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSambanganList((prev) => prev.map((item) => (item.id === id ? { ...item, ...payload } : item)));
        await refreshData();
        showToast(data.message || "Jadwal mudif / kunjungan berhasil diperbarui", "success");
        return { success: true, message: data.message || "Jadwal mudif / kunjungan berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui jadwal mudif";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const approveSambangan = async (
    id: string,
    status: "TERKONFIRMASI" | "DITOLAK" | "SELESAI" | "BATAL"
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/sambangan/approve", {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(true),
        body: JSON.stringify({ id, status })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Status mudif / kunjungan diperbarui", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal memperbarui status mudif";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteSambangan = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/sambangan?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAuthHeaders(false)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Jadwal mudif / kunjungan berhasil dihapus", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus jadwal mudif";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addCatatanMusyrif = async (payload: Omit<CatatanMusyrif, "id" | "createdAt">): Promise<{ success: boolean; message: string }> => {
    const clientId = `not-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const bodyPayload: Record<string, unknown> = { ...payload, id: clientId };
    const enqueueCatatan = async () => {
      setCatatanMusyrifList((prev) => [{ ...payload, id: clientId, createdAt: formatWIBDateTime(new Date()) }, ...prev]);
      await enqueueOfflineMutation({
        clientId,
        category: "CATATAN_MUSYRIF",
        label: `Catatan Musyrif • ${payload.santriName} (${payload.periode})`,
        endpoint: "/api/monitoring/catatan-musyrif",
        method: "POST",
        payload: bodyPayload,
        actorName: currentUser?.name || payload.musyrifName || "Musyrif",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Catatan musyrif disimpan di antrean offline";
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueCatatan();
    }
    try {
      const res = await fetch("/api/monitoring/catatan-musyrif", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(bodyPayload)
      });
      if (res.status === 503) return enqueueCatatan();
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Catatan musyrif disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menyimpan ulasan musyrif";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      if (isOfflineNetworkFailure(e)) return enqueueCatatan();
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateCatatanMusyrif = async (id: string, payload: Partial<CatatanMusyrif>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/catatan-musyrif", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ ...payload, id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setCatatanMusyrifList((prev) => prev.map((item) => (item.id === id ? { ...item, ...payload } : item)));
        await refreshData();
        showToast(data.message || "Catatan ulasan musyrif berhasil diperbarui", "success");
        return { success: true, message: data.message || "Catatan ulasan musyrif berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui catatan musyrif";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteCatatanMusyrif = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/catatan-musyrif?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setCatatanMusyrifList((prev) => prev.filter((item) => item.id !== id));
        await refreshData();
        showToast(data.message || "Catatan ulasan musyrif berhasil dihapus", "info");
        return { success: true, message: data.message || "Catatan ulasan musyrif berhasil dihapus" };
      }
      const errMsg = data.message || "Gagal menghapus catatan musyrif";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const addKeaktifan = async (payload: Omit<KeaktifanRecord, "id" | "createdAt">): Promise<{ success: boolean; message: string }> => {
    const clientId = `kkt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const bodyPayload: Record<string, unknown> = { ...payload, id: clientId };
    const enqueueKeaktifan = async () => {
      setKeaktifanList((prev) => [{ ...payload, id: clientId, createdAt: formatWIBDateTime(new Date()) }, ...prev]);
      await enqueueOfflineMutation({
        clientId,
        category: "KEAKTIFAN",
        label: `Keaktifan • ${payload.santriName} (${payload.namaKegiatan})`,
        endpoint: "/api/monitoring/keaktifan",
        method: "POST",
        payload: bodyPayload,
        actorName: currentUser?.name || payload.pembinaName || "Pembina",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Keaktifan santri disimpan di antrean offline";
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueKeaktifan();
    }
    try {
      const res = await fetch("/api/monitoring/keaktifan", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify(bodyPayload)
      });
      if (res.status === 503) return enqueueKeaktifan();
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Keaktifan santri disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menyimpan keaktifan santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      if (isOfflineNetworkFailure(e)) return enqueueKeaktifan();
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateKeaktifan = async (id: string, payload: Partial<KeaktifanRecord>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/keaktifan", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ ...payload, id })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setKeaktifanList((prev) => prev.map((item) => (item.id === id ? { ...item, ...payload } : item)));
        await refreshData();
        showToast(data.message || "Data keaktifan berhasil diperbarui", "success");
        return { success: true, message: data.message || "Data keaktifan berhasil diperbarui" };
      }
      const errMsg = data.message || "Gagal memperbarui keaktifan santri";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteKeaktifan = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/keaktifan?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Catatan keaktifan dihapus", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus keaktifan";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const updateNilaiMateriConfig = async (config: NilaiMateriConfigItem[]): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/nilai-materi/config", {
        method: "PUT",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({ config })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNilaiMateriConfig(config);
        showToast(data.message || "Struktur materi disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menyimpan struktur materi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const saveNilaiMateriBatch = async (payload: {
    santriId: string;
    santriName: string;
    santriClass: string;
    gender: string;
    semester: string;
    items: Array<{ materi: string; subMateri: string; nilai: number; catatan?: string }>;
  }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch("/api/monitoring/nilai-materi/batch", {
        method: "POST",
        headers: getAuthHeaders(true),
        credentials: "include",
        body: JSON.stringify({
          ...payload,
          guruId: currentUser.id,
          guruName: currentUser.name
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Nilai materi santri disimpan", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menyimpan nilai materi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const deleteNilaiMateri = async (id: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/monitoring/nilai-materi?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || "Nilai materi dihapus", "success");
        await refreshData();
        return { success: true, message: data.message };
      }
      const errMsg = data.message || "Gagal menghapus nilai materi";
      showToast(errMsg, "error");
      return { success: false, message: errMsg };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Kesalahan jaringan";
      showToast(msg, "error");
      return { success: false, message: msg };
    }
  };

  const runKmiMutation = async (fn: () => Promise<{ success: boolean; message: string }>) => {
    const res = await fn();
    showToast(res.message, res.success ? "success" : "error");
    if (res.success) {
      await refreshData();
    }
    return res;
  };

  const saveKmiAbsensiBatch = async (payload: Parameters<typeof postKmiAbsensiBatch>[0]) => {
    const enqueueKmiAbs = async () => {
      await enqueueOfflineMutation({
        category: "KMI_ABSENSI",
        label: `Absen KBM Kelas ${payload.class} JP ${payload.jpSlot || 1} • ${payload.mapelName || "KMI"} (${payload.records.length} santri)`,
        endpoint: "/api/kmi/absensi",
        method: "POST",
        payload: payload as unknown as Record<string, unknown>,
        actorName: currentUser?.name || payload.petugasName || "Petugas KMI",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = `Absensi KBM (${payload.records.length} santri) disimpan di antrean offline`;
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueKmiAbs();
    }
    const res = await postKmiAbsensiBatch(payload);
    if (!res.success && isOfflineNetworkFailure(res.message)) {
      return enqueueKmiAbs();
    }
    showToast(res.message, res.success ? "success" : "error");
    if (res.success) {
      await refreshData();
    }
    return res;
  };
  const updateKmiAbsensiItem = (payload: Parameters<typeof putKmiAbsensi>[0]) => runKmiMutation(() => putKmiAbsensi(payload));
  const deleteKmiAbsensiItem = (id: string) => runKmiMutation(() => deleteKmiAbsensiApi(id));
  const addKmiIzin = async (payload: Parameters<typeof postKmiIzin>[0]) => {
    const enqueueKmiIzin = async () => {
      const target = santriList.find((s) => s.id === payload.santriId);
      await enqueueOfflineMutation({
        category: "KMI_IZIN",
        label: `Izin KMI (${payload.status}) • ${target?.name || payload.santriId} (${payload.date})`,
        endpoint: "/api/kmi/izin",
        method: "POST",
        payload: payload as unknown as Record<string, unknown>,
        actorName: currentUser?.name || payload.petugasName || "Petugas KMI",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Izin sekolah KMI disimpan di antrean offline";
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueKmiIzin();
    }
    const res = await postKmiIzin(payload);
    if (!res.success && isOfflineNetworkFailure(res.message)) {
      return enqueueKmiIzin();
    }
    showToast(res.message, res.success ? "success" : "error");
    if (res.success) {
      await refreshData();
    }
    return res;
  };
  const approveKmiIzinItem = (id: string, approvalStatus: Extract<KmiApprovalStatus, "DISETUJUI" | "DITOLAK">) =>
    runKmiMutation(() => patchApproveKmiIzin(id, approvalStatus));
  const deleteKmiIzinItem = (id: string) => runKmiMutation(() => deleteKmiIzinApi(id));
  const addKmiPenilaian = async (payload: Parameters<typeof postKmiPenilaian>[0]) => {
    const clientId = payload.id || `kmip-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nextPayload = { ...payload, id: clientId };
    const enqueueKmiPen = async () => {
      const target = santriList.find((s) => s.id === payload.santriId);
      await enqueueOfflineMutation({
        clientId,
        category: "KMI_PENILAIAN",
        label: `KMI ${payload.type} • ${target?.name || payload.santriId} (${payload.indicatorText})`,
        endpoint: "/api/kmi/penilaian",
        method: "POST",
        payload: nextPayload as unknown as Record<string, unknown>,
        actorName: currentUser?.name || payload.petugasName || "Petugas KMI",
        actorRole: activeRole || currentUser?.role || ""
      });
      await reloadOfflineQueue();
      const msg = "Penilaian KMI disimpan di antrean offline";
      showToast(msg, "info");
      return { success: true, message: msg };
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return enqueueKmiPen();
    }
    const res = await postKmiPenilaian(nextPayload);
    if (!res.success && isOfflineNetworkFailure(res.message)) {
      return enqueueKmiPen();
    }
    showToast(res.message, res.success ? "success" : "error");
    if (res.success) {
      await refreshData();
    }
    return res;
  };
  const deleteKmiPenilaianItem = (id: string) => runKmiMutation(() => deleteKmiPenilaianApi(id));
  const addKmiCategory = (payload: Parameters<typeof postKmiCategory>[0]) => runKmiMutation(() => postKmiCategory(payload));
  const updateKmiCategoryItem = (payload: Parameters<typeof putKmiCategory>[0]) => runKmiMutation(() => putKmiCategory(payload));
  const deleteKmiCategoryItem = (id: string) => runKmiMutation(() => deleteKmiCategoryApi(id));
  const addKmiHoliday = (payload: Parameters<typeof postKmiHoliday>[0]) => runKmiMutation(() => postKmiHoliday(payload));
  const deleteKmiHolidayItem = (id: string) => runKmiMutation(() => deleteKmiHolidayApi(id));
  const addKmiMapel = (payload: Parameters<typeof postKmiMapel>[0]) => runKmiMutation(() => postKmiMapel(payload));
  const updateKmiMapelItem = (payload: Parameters<typeof putKmiMapel>[0]) => runKmiMutation(() => putKmiMapel(payload));
  const deleteKmiMapelItem = (id: string) => runKmiMutation(() => deleteKmiMapelApi(id));
  const addKmiJadwal = (payload: Parameters<typeof postKmiJadwal>[0]) => runKmiMutation(() => postKmiJadwal(payload));
  const updateKmiJadwalItem = (payload: Parameters<typeof putKmiJadwal>[0]) => runKmiMutation(() => putKmiJadwal(payload));
  const deleteKmiJadwalItem = (id: string) => runKmiMutation(() => deleteKmiJadwalApi(id));

  return (
    <MizanContext.Provider
      value={{
        currentUser,
        activeRole,
        isAuthenticated,
        isAuthLoading,
        userList,
        switchRole,
        loginUser,
        logoutUser,
        updateUserAvatar,
        santriList,
        accessibleSantriList,
        getSantri,
        addSantri,
        importSantriBatch,
        updateSantri,
        deleteSantri,
        deleteSantriBulk,
        categories,
        guruList,
        setGuruStatus,
        penilaianList,
        addPenilaian,
        updatePenilaian,
        deletePenilaian,
        deletePenilaianBulk,
        submitSanggahan,
        resolveSanggahan,
        absensiList,
        batchAddAbsensi,
        updateAbsensi,
        deleteAbsensi,
        deleteAbsensiBulk,
        kelasList,
        classList,
        addClass,
        updateClass,
        removeClass,
        removeClassBulk,
        settings,
        updateSettings,
        toasts,
        showToast,
        dismissToast,
        addIndikatorToUnsur,
        updateIndikatorItem,
        deleteIndikatorItem,
        addCategory,
        updateCategory,
        deleteCategory,
        addUnsurToCategory,
        updateUnsur,
        deleteUnsur,
        addUser,
        updateUser,
        deleteUser,
        deleteUserBulk,
        refreshData,
        isDbConnected,
        isMobileNavOpen,
        setIsMobileNavOpen,
        feedbackList,
        addFeedback,
        updateFeedbackStatus,
        deleteFeedback,
        isFeedbackModalOpen,
        setIsFeedbackModalOpen,
        feedbackInitialType,
        openFeedbackModal,
        notificationList,
        readNotifIds,
        addNotification,
        updateNotification,
        deleteNotification,
        toggleNotificationActive,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        tahfidzList,
        addTahfidz,
        updateTahfidz,
        deleteTahfidz,
        deleteTahfidzBulk,
        kesehatanList,
        addKesehatan,
        updateKesehatan,
        deleteKesehatan,
        perizinanList,
        addPerizinan,
        updatePerizinan,
        deletePerizinan,
        approvePerizinan,
        updatePerizinanSettings,
        updateSantriIzinLock,
        verifyGatePass,
        sambanganList,
        addSambangan,
        updateSambangan,
        approveSambangan,
        deleteSambangan,
        catatanMusyrifList,
        addCatatanMusyrif,
        updateCatatanMusyrif,
        deleteCatatanMusyrif,
        keaktifanList,
        addKeaktifan,
        updateKeaktifan,
        deleteKeaktifan,
        nilaiMateriConfig,
        nilaiMateriList,
        updateNilaiMateriConfig,
        saveNilaiMateriBatch,
        deleteNilaiMateri,
        getAuthHeaders,
        kmiAbsensiList,
        kmiIzinList,
        kmiHolidays,
        kmiCategories,
        kmiPenilaianList,
        kmiMapelList,
        kmiJadwalList,
        kmiJurnalList,
        saveKmiAbsensiBatch,
        updateKmiAbsensiItem,
        deleteKmiAbsensiItem,
        addKmiIzin,
        approveKmiIzinItem,
        deleteKmiIzinItem,
        addKmiPenilaian,
        deleteKmiPenilaianItem,
        addKmiCategory,
        updateKmiCategoryItem,
        deleteKmiCategoryItem,
        addKmiHoliday,
        deleteKmiHolidayItem,
        addKmiMapel,
        updateKmiMapelItem,
        deleteKmiMapelItem,
        addKmiJadwal,
        updateKmiJadwalItem,
        deleteKmiJadwalItem,
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
        isOnline,
        offlineQueue,
        pendingSyncCount,
        failedSyncCount,
        isSyncingQueue,
        lastSyncedAt,
        lastCacheSavedAt,
        syncOfflineQueue,
        retryOfflineItem,
        removeOfflineItem,
        clearFailedOfflineItems,
        clearAllOfflineItems,
        warmOfflineCache
      }}
    >
      {children}
    </MizanContext.Provider>
  );
}

export function useMizan() {
  const context = useContext(MizanContext);
  if (!context) {
    throw new Error("useMizan must be used within a MizanProvider");
  }
  return context;
}
