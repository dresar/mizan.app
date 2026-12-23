"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import { useMizan } from "@/lib/mizan-context";
import { Santri, getSantriDisciplineStatus } from "@/lib/mock-data";

const emptySubscribe = () => () => {};

export function useOrtuSantri() {
  const {
    santriList,
    penilaianList,
    absensiList,
    settings,
    currentUser,
    tahfidzList,
    kesehatanList,
    perizinanList,
    sambanganList,
    catatanMusyrifList,
    keaktifanList,
    nilaiMateriList,
    feedbackList,
    kmiAbsensiList,
    kmiIzinList,
    kmiPenilaianList,
    kmiHolidays,
    kmiMapelList,
    showToast
  } = useMizan();

  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [manualSantriId, setSelectedSantriId] = useState<string>("");

  const selectedSantriId = useMemo(() => {
    if (manualSantriId) return manualSantriId;
    if (currentUser?.role === "ORTU" && currentUser?.santriId) {
      return currentUser.santriId;
    }
    if (!isClient) return "";
    try {
      return localStorage.getItem("mizan_ortu_santri_id") || "";
    } catch {
      return "";
    }
  }, [manualSantriId, currentUser, isClient]);

  const selectedSantri = useMemo(() => {
    if (!santriList.length) return null;
    if (selectedSantriId) {
      const match = santriList.find((s) => s.id === selectedSantriId);
      if (match) return match;
    }
    if (currentUser?.role === "ORTU" && santriList.length === 1) {
      return santriList[0];
    }
    return null;
  }, [selectedSantriId, santriList, currentUser]);

  const selectSantri = (santri: Santri) => {
    setSelectedSantriId(santri.id);
    try {
      localStorage.setItem("mizan_ortu_santri_id", santri.id);
    } catch {
      void 0;
    }
    showToast(`${santri.name} dimuat`, "success");
  };

  const clearSelection = () => {
    setSelectedSantriId("");
    try {
      localStorage.removeItem("mizan_ortu_santri_id");
    } catch {
      void 0;
    }
  };

  const studentPenilaian = useMemo(() => {
    if (!selectedSantri) return [];
    return penilaianList
      .filter(
        (p) =>
          p.santriId === selectedSantri.id ||
          (Boolean(selectedSantri.nis) && p.santriId === selectedSantri.nis)
      )
      .sort((a, b) => {
        const da = a.rawCreatedAt ? new Date(a.rawCreatedAt).getTime() : 0;
        const db = b.rawCreatedAt ? new Date(b.rawCreatedAt).getTime() : 0;
        return db - da;
      });
  }, [selectedSantri, penilaianList]);

  const hasanahRecords = useMemo(
    () =>
      studentPenilaian.filter(
        (p) => (p.type || "").toUpperCase() === "HASANAH" && p.dueProcessStatus !== "DIBATALKAN"
      ),
    [studentPenilaian]
  );
  const sayyiahRecords = useMemo(
    () =>
      studentPenilaian.filter(
        (p) => (p.type || "").toUpperCase() === "SAYYIAH" && p.dueProcessStatus !== "DIBATALKAN"
      ),
    [studentPenilaian]
  );
  const latestSayyiah = useMemo(() => (sayyiahRecords.length > 0 ? sayyiahRecords[0] : null), [sayyiahRecords]);

  const studentAbsensi = useMemo(() => {
    if (!selectedSantri) return [];
    return absensiList
      .filter((a) => a.santriId === selectedSantri.id)
      .sort((a, b) => {
        const da = a.rawCreatedAt ? new Date(a.rawCreatedAt).getTime() : 0;
        const db = b.rawCreatedAt ? new Date(b.rawCreatedAt).getTime() : 0;
        return db - da;
      });
  }, [selectedSantri, absensiList]);

  const childTahfidz = useMemo(
    () => (selectedSantri ? tahfidzList.filter((t) => t.santriId === selectedSantri.id) : []),
    [selectedSantri, tahfidzList]
  );

  const childKesehatan = useMemo(
    () => (selectedSantri ? kesehatanList.filter((k) => k.santriId === selectedSantri.id) : []),
    [selectedSantri, kesehatanList]
  );

  const childPerizinan = useMemo(
    () => (selectedSantri ? perizinanList.filter((p) => p.santriId === selectedSantri.id) : []),
    [selectedSantri, perizinanList]
  );

  const childSambangan = useMemo(
    () => (selectedSantri ? sambanganList.filter((s) => s.santriId === selectedSantri.id) : []),
    [selectedSantri, sambanganList]
  );

  const childCatatanMusyrif = useMemo(
    () => (selectedSantri ? catatanMusyrifList.filter((m) => m.santriId === selectedSantri.id) : []),
    [selectedSantri, catatanMusyrifList]
  );

  const childKeaktifan = useMemo(
    () => (selectedSantri ? keaktifanList.filter((k) => k.santriId === selectedSantri.id) : []),
    [selectedSantri, keaktifanList]
  );

  const childNilaiMateri = useMemo(
    () => (selectedSantri ? nilaiMateriList.filter((n) => n.santriId === selectedSantri.id) : []),
    [selectedSantri, nilaiMateriList]
  );

  const childKmiAbsensi = useMemo(
    () => (selectedSantri ? kmiAbsensiList.filter((a) => a.santriId === selectedSantri.id) : []),
    [selectedSantri, kmiAbsensiList]
  );

  const childKmiIzin = useMemo(
    () => (selectedSantri ? kmiIzinList.filter((z) => z.santriId === selectedSantri.id) : []),
    [selectedSantri, kmiIzinList]
  );

  const childKmiPenilaian = useMemo(
    () => (selectedSantri ? kmiPenilaianList.filter((p) => p.santriId === selectedSantri.id) : []),
    [selectedSantri, kmiPenilaianList]
  );

  const childFeedbacks = useMemo(() => {
    if (!selectedSantri) return [];
    const targetUserId = `ortu-${selectedSantri.id}`;
    const currentUserId = currentUser?.role === "ORTU" ? currentUser.id : "";
    const nisTag = `- ${selectedSantri.nis.toLowerCase()}]`;
    return feedbackList.filter((f) => {
      if (f.userId && (f.userId === targetUserId || (currentUserId && f.userId === currentUserId))) {
        return true;
      }
      const titleLower = (f.title || "").toLowerCase();
      return titleLower.includes(nisTag);
    });
  }, [selectedSantri, feedbackList, currentUser]);

  const disciplineStatus = useMemo(
    () => (selectedSantri ? getSantriDisciplineStatus(selectedSantri.currentScore, settings) : null),
    [selectedSantri, settings]
  );

  const waContactUrl = useMemo(() => {
    if (!selectedSantri) return "";
    const configured =
      selectedSantri.gender === "Putri"
        ? settings.waPengasuhanPutri
        : settings.waPengasuhanPutra;
    const raw = (selectedSantri.musyrifPhone || configured || "").trim();
    const digits = raw.replace(/\D/g, "");
    if (!digits) return "";
    const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
    const msg = `Assalamu'alaikum Pengasuhan, saya wali dari ${selectedSantri.name} (${selectedSantri.class}).`;
    return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
  }, [selectedSantri, settings.waPengasuhanPutra, settings.waPengasuhanPutri]);

  return {
    isClient,
    selectedSantri,
    selectedSantriId,
    setSelectedSantriId,
    selectSantri,
    clearSelection,
    studentPenilaian,
    hasanahRecords,
    sayyiahRecords,
    latestSayyiah,
    studentAbsensi,
    childTahfidz,
    childKesehatan,
    childPerizinan,
    childSambangan,
    childCatatanMusyrif,
    childKeaktifan,
    childNilaiMateri,
    childKmiAbsensi,
    childKmiIzin,
    childKmiPenilaian,
    kmiHolidays,
    kmiMapelList,
    childFeedbacks,
    disciplineStatus,
    waContactUrl
  };
}
