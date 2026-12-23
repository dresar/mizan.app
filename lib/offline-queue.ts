import * as XLSX from "xlsx";
import { formatWIBDateTime, getWIBDate } from "./date-utils";

export type OfflineQueueCategory =
  | "ABSENSI_SHOLAT"
  | "PENILAIAN"
  | "KMI_ABSENSI"
  | "KMI_PENILAIAN"
  | "KMI_IZIN"
  | "TAHFIDZ"
  | "KESEHATAN"
  | "KEAKTIFAN"
  | "CATATAN_MUSYRIF";

export type OfflineQueueStatus = "PENDING" | "SYNCING" | "FAILED";

export interface OfflineQueueItem {
  id: string;
  clientId: string;
  category: OfflineQueueCategory;
  label: string;
  endpoint: string;
  method: "POST" | "PUT" | "PATCH";
  payload: Record<string, unknown>;
  status: OfflineQueueStatus;
  retryCount: number;
  lastError: string;
  createdAt: string;
  updatedAt: string;
  actorName: string;
  actorRole: string;
}

export interface OfflineCacheSnapshot {
  key: string;
  savedAt: string;
  data: Record<string, unknown>;
}

const DB_NAME = "mizan_offline_db";
const DB_VERSION = 1;
const STORE_QUEUE = "sync_queue";
const STORE_CACHE = "cache_snapshot";
const LS_QUEUE_KEY = "mizan_offline_queue_fallback_v1";
const CHANNEL_NAME = "mizan_offline_sync_channel";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_QUEUE)) {
          const store = db.createObjectStore(STORE_QUEUE, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt", { unique: false });
          store.createIndex("status", "status", { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_CACHE)) {
          db.createObjectStore(STORE_CACHE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function readFallbackQueue(): OfflineQueueItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackQueue(items: OfflineQueueItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(items));
  } catch {
    void 0;
  }
}

function notifyQueueChanged(): void {
  if (typeof window === "undefined") return;
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "QUEUE_UPDATED", at: Date.now() });
      ch.close();
    }
  } catch {
    void 0;
  }
  try {
    window.dispatchEvent(new CustomEvent("mizan-offline-queue-updated"));
  } catch {
    void 0;
  }
}

export function subscribeOfflineQueueUpdates(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  let channel: BroadcastChannel | null = null;
  const onEvent = () => callback();
  window.addEventListener("mizan-offline-queue-updated", onEvent);
  window.addEventListener("storage", onEvent);
  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = () => callback();
    }
  } catch {
    channel = null;
  }
  return () => {
    window.removeEventListener("mizan-offline-queue-updated", onEvent);
    window.removeEventListener("storage", onEvent);
    if (channel) {
      try {
        channel.close();
      } catch {
        void 0;
      }
    }
  };
}

export function isOfflineNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!err) return false;
  if (err instanceof TypeError) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed") ||
    msg.includes("network request failed") ||
    msg.includes("offline")
  );
}

export async function registerBackgroundSyncTag(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    if (reg?.sync && typeof reg.sync.register === "function") {
      await reg.sync.register("mizan-offline-sync");
    }
  } catch {
    void 0;
  }
}

export async function listOfflineQueue(): Promise<OfflineQueueItem[]> {
  const db = await openOfflineDb();
  if (!db) {
    return readFallbackQueue().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as OfflineQueueItem[]) : [];
        rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(rows);
      };
      req.onerror = () => resolve(readFallbackQueue());
    } catch {
      resolve(readFallbackQueue());
    }
  });
}

export async function enqueueOfflineMutation(input: {
  clientId?: string;
  category: OfflineQueueCategory;
  label: string;
  endpoint: string;
  method?: "POST" | "PUT" | "PATCH";
  payload: Record<string, unknown>;
  actorName?: string;
  actorRole?: string;
}): Promise<OfflineQueueItem> {
  const nowIso = new Date().toISOString();
  const id = `q-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const item: OfflineQueueItem = {
    id,
    clientId: input.clientId || id,
    category: input.category,
    label: input.label,
    endpoint: input.endpoint,
    method: input.method || "POST",
    payload: input.payload,
    status: "PENDING",
    retryCount: 0,
    lastError: "",
    createdAt: nowIso,
    updatedAt: nowIso,
    actorName: input.actorName || "Petugas",
    actorRole: input.actorRole || ""
  };

  const db = await openOfflineDb();
  if (!db) {
    const list = readFallbackQueue();
    list.push(item);
    writeFallbackQueue(list);
    notifyQueueChanged();
    void registerBackgroundSyncTag();
    return item;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        const list = readFallbackQueue();
        list.push(item);
        writeFallbackQueue(list);
        resolve();
      };
    } catch {
      const list = readFallbackQueue();
      list.push(item);
      writeFallbackQueue(list);
      resolve();
    }
  });

  notifyQueueChanged();
  void registerBackgroundSyncTag();
  return item;
}

export async function updateOfflineQueueItem(
  id: string,
  patch: Partial<Pick<OfflineQueueItem, "status" | "retryCount" | "lastError" | "updatedAt">>
): Promise<void> {
  const nowIso = new Date().toISOString();
  const db = await openOfflineDb();
  if (!db) {
    const list = readFallbackQueue().map((item) =>
      item.id === id ? { ...item, ...patch, updatedAt: patch.updatedAt || nowIso } : item
    );
    writeFallbackQueue(list);
    notifyQueueChanged();
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      const store = tx.objectStore(STORE_QUEUE);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const cur = getReq.result as OfflineQueueItem | undefined;
        if (cur) {
          store.put({ ...cur, ...patch, updatedAt: patch.updatedAt || nowIso });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  notifyQueueChanged();
}

export async function removeOfflineQueueItem(id: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) {
    writeFallbackQueue(readFallbackQueue().filter((item) => item.id !== id));
    notifyQueueChanged();
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_QUEUE, "readwrite");
      tx.objectStore(STORE_QUEUE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  notifyQueueChanged();
}

export async function clearOfflineQueue(statusFilter?: OfflineQueueStatus): Promise<void> {
  const items = await listOfflineQueue();
  const targets = statusFilter ? items.filter((i) => i.status === statusFilter) : items;
  for (const item of targets) {
    await removeOfflineQueueItem(item.id);
  }
}

export async function saveOfflineSnapshot(key: string, data: Record<string, unknown>): Promise<string> {
  const savedAt = new Date().toISOString();
  const entry: OfflineCacheSnapshot = { key, savedAt, data };
  const db = await openOfflineDb();
  if (!db) {
    try {
      localStorage.setItem(`mizan_snap_${key}`, JSON.stringify(entry));
    } catch {
      void 0;
    }
    return savedAt;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, "readwrite");
      tx.objectStore(STORE_CACHE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  return savedAt;
}

export async function loadOfflineSnapshot(key: string): Promise<OfflineCacheSnapshot | null> {
  const db = await openOfflineDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(`mizan_snap_${key}`);
      if (!raw) return null;
      return JSON.parse(raw) as OfflineCacheSnapshot;
    } catch {
      return null;
    }
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, "readonly");
      const req = tx.objectStore(STORE_CACHE).get(key);
      req.onsuccess = () => {
        resolve((req.result as OfflineCacheSnapshot | undefined) || null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function requestWarmCacheRoutes(routes: string[]): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: "CACHE_ROUTES",
      routes
    });
    return true;
  }
  try {
    await Promise.allSettled(routes.map((r) => fetch(r, { credentials: "include" })));
    return true;
  } catch {
    return false;
  }
}

export function getOfflineCategoryLabel(category: OfflineQueueCategory): string {
  switch (category) {
    case "ABSENSI_SHOLAT":
      return "Absensi Sholat";
    case "PENILAIAN":
      return "Penilaian Sikap";
    case "KMI_ABSENSI":
      return "Absensi KBM KMI";
    case "KMI_PENILAIAN":
      return "Penilaian KMI";
    case "KMI_IZIN":
      return "Izin Sekolah KMI";
    case "TAHFIDZ":
      return "Setoran Tahfidz";
    case "KESEHATAN":
      return "Poskestren";
    case "KEAKTIFAN":
      return "Keaktifan Santri";
    case "CATATAN_MUSYRIF":
      return "Catatan Musyrif";
    default:
      return category;
  }
}

export function exportOfflineQueueExcel(items: OfflineQueueItem[]): void {
  const rows = items.map((item, idx) => ({
    No: idx + 1,
    "ID Antrean": item.id,
    Modul: getOfflineCategoryLabel(item.category),
    Ringkasan: item.label,
    Status: item.status,
    Petugas: item.actorName,
    Peran: item.actorRole,
    "Waktu Input (WIB)": formatWIBDateTime(item.createdAt, true),
    Percobaan: item.retryCount,
    "Pesan Error": item.lastError || "-",
    Endpoint: `${item.method} ${item.endpoint}`
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Antrean Offline");
  XLSX.writeFile(wb, `MIZAN_Antrean_Offline_${getWIBDate()}.xlsx`);
}
