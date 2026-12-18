import type {
  KmiAbsensiRecord,
  KmiApprovalStatus,
  KmiCategoryRecord,
  KmiHolidayRecord,
  KmiIzinSekolahRecord,
  KmiPenilaianRecord,
} from "./kmi-types";

function kmiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    try {
      const tok = localStorage.getItem("mizan_token");
      if (tok) headers["Authorization"] = `Bearer ${tok}`;
    } catch {
      void 0;
    }
  }
  return headers;
}

async function kmiRequest<T = Record<string, unknown>>(
  url: string,
  options?: RequestInit
): Promise<{ success: boolean; message: string; data?: T }> {
  try {
    const res = await fetch(url, {
      credentials: "include",
      ...options,
      headers: {
        ...kmiHeaders(),
        ...(options?.headers || {}),
      },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      return {
        success: false,
        message: json.message || json.error || `Gagal (${res.status})`,
      };
    }
    return {
      success: true,
      message: json.message || "Berhasil",
      data: json as T,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Koneksi gagal",
    };
  }
}

export async function fetchKmiAbsensi(params?: {
  gender?: string;
  date?: string;
  className?: string;
  santriId?: string;
}): Promise<KmiAbsensiRecord[]> {
  const qs = new URLSearchParams();
  if (params?.gender) qs.set("gender", params.gender);
  if (params?.date) qs.set("date", params.date);
  if (params?.className) qs.set("class", params.className);
  if (params?.santriId) qs.set("santriId", params.santriId);
  const res = await kmiRequest<{ kmiAbsensi?: KmiAbsensiRecord[] }>(
    `/api/kmi/absensi${qs.toString() ? `?${qs.toString()}` : ""}`
  );
  return res.data?.kmiAbsensi || [];
}

export async function fetchKmiIzin(params?: {
  gender?: string;
  date?: string;
  santriId?: string;
}): Promise<KmiIzinSekolahRecord[]> {
  const qs = new URLSearchParams();
  if (params?.gender) qs.set("gender", params.gender);
  if (params?.date) qs.set("date", params.date);
  if (params?.santriId) qs.set("santriId", params.santriId);
  const res = await kmiRequest<{ kmiIzin?: KmiIzinSekolahRecord[] }>(
    `/api/kmi/izin${qs.toString() ? `?${qs.toString()}` : ""}`
  );
  return res.data?.kmiIzin || [];
}

export async function fetchKmiPenilaian(params?: {
  gender?: string;
  type?: string;
  santriId?: string;
}): Promise<KmiPenilaianRecord[]> {
  const qs = new URLSearchParams();
  if (params?.gender) qs.set("gender", params.gender);
  if (params?.type) qs.set("type", params.type);
  if (params?.santriId) qs.set("santriId", params.santriId);
  const res = await kmiRequest<{ kmiPenilaian?: KmiPenilaianRecord[] }>(
    `/api/kmi/penilaian${qs.toString() ? `?${qs.toString()}` : ""}`
  );
  return res.data?.kmiPenilaian || [];
}

export async function fetchKmiCategories(): Promise<KmiCategoryRecord[]> {
  const res = await kmiRequest<{ kmiCategories?: KmiCategoryRecord[] }>("/api/kmi/categories");
  return res.data?.kmiCategories || [];
}

export async function fetchKmiHolidays(): Promise<KmiHolidayRecord[]> {
  const res = await kmiRequest<{ kmiHolidays?: KmiHolidayRecord[] }>("/api/kmi/holidays");
  return res.data?.kmiHolidays || [];
}

export async function postKmiAbsensiBatch(payload: {
  date: string;
  jpSlot?: number;
  class: string;
  gender: string;
  petugasId: string;
  petugasName: string;
  records: Array<{ santriId: string; jpSlot?: number; status: string; notes?: string }>;
}) {
  return kmiRequest("/api/kmi/absensi", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function putKmiAbsensi(payload: { id: string; status: string; notes?: string }) {
  return kmiRequest("/api/kmi/absensi", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteKmiAbsensiApi(id: string) {
  return kmiRequest(`/api/kmi/absensi?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function postKmiIzin(payload: {
  santriId: string;
  date: string;
  mode: "harian" | "jp";
  jpStart: number;
  jpEnd: number;
  status: "Izin" | "Sakit";
  approvalStatus?: KmiApprovalStatus;
  alasan: string;
  refPengasuhan?: string;
  petugasId: string;
  petugasName: string;
}) {
  return kmiRequest("/api/kmi/izin", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function patchApproveKmiIzin(id: string, approvalStatus: "DISETUJUI" | "DITOLAK") {
  return kmiRequest("/api/kmi/izin/approve", {
    method: "PATCH",
    body: JSON.stringify({ id, approvalStatus }),
  });
}

export async function deleteKmiIzinApi(id: string) {
  return kmiRequest(`/api/kmi/izin?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function postKmiPenilaian(payload: {
  santriId: string;
  petugasId: string;
  petugasName: string;
  type: "PRESTASI" | "PELANGGARAN";
  category: string;
  indicatorText: string;
  tingkat: string;
  score: number;
  date: string;
  jpRange?: string;
  location?: string;
  notes?: string;
  proofUrl?: string;
  proofFileName?: string;
}) {
  return kmiRequest("/api/kmi/penilaian", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteKmiPenilaianApi(id: string) {
  return kmiRequest(`/api/kmi/penilaian?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function postKmiCategory(payload: Omit<KmiCategoryRecord, "id" | "createdAt">) {
  return kmiRequest("/api/kmi/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function putKmiCategory(payload: KmiCategoryRecord) {
  return kmiRequest("/api/kmi/categories", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteKmiCategoryApi(id: string) {
  return kmiRequest(`/api/kmi/categories?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function postKmiHoliday(payload: {
  date: string;
  keterangan: string;
  scope?: string;
  createdBy?: string;
}) {
  return kmiRequest("/api/kmi/holidays", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteKmiHolidayApi(id: string) {
  return kmiRequest(`/api/kmi/holidays?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function uploadKmiProofFile(
  file: File
): Promise<{ success: boolean; url?: string; fileName?: string; message?: string }> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const headers: Record<string, string> = {};
    if (typeof window !== "undefined") {
      try {
        const tok = localStorage.getItem("mizan_token");
        if (tok) headers["Authorization"] = `Bearer ${tok}`;
      } catch {
        void 0;
      }
    }
    const res = await fetch("/api/upload-proof", {
      method: "POST",
      credentials: "include",
      headers,
      body: formData,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      return { success: false, message: json.message || "Gagal mengunggah bukti" };
    }
    return {
      success: true,
      url: json.url || json.data?.url || "",
      fileName: file.name,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Gagal unggah bukti",
    };
  }
}
