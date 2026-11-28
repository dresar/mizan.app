"use client";

import { useState, useEffect, useMemo } from "react";
import { useMizan } from "@/lib/mizan-context";
import { Santri, getSantriDisciplineStatus } from "@/lib/mock-data";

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
    feedbackList,
    showToast
  } = useMizan();

  const [selectedSantriId, setSelectedSantriId] = useState<string>("");
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    if (currentUser?.role === "ORTU" && currentUser?.santriId) {
      setSelectedSantriId(currentUser.santriId);
    } else {
      try {
        const savedId = localStorage.getItem("mizan_ortu_santri_id");
        if (savedId) {
          setSelectedSantriId(savedId);
        }
      } catch {
        void 0;
      }
    }
  }, [currentUser]);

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
      .filter((p) => p.santriId === selectedSantri.id)
      .sort((a, b) => {
        const da = a.rawCreatedAt ? new Date(a.rawCreatedAt).getTime() : 0;
        const db = b.rawCreatedAt ? new Date(b.rawCreatedAt).getTime() : 0;
        return db - da;
      });
  }, [selectedSantri, penilaianList]);

  const hasanahRecords = useMemo(() => studentPenilaian.filter((p) => p.type === "HASANAH"), [studentPenilaian]);
  const sayyiahRecords = useMemo(() => studentPenilaian.filter((p) => p.type === "SAYYIAH"), [studentPenilaian]);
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

  const childFeedbacks = useMemo(() => {
    if (!selectedSantri) return [];
    const nisLower = selectedSantri.nis.toLowerCase();
    const nameLower = selectedSantri.name.toLowerCase();
    return feedbackList.filter((f) => {
      const titleLower = (f.title || "").toLowerCase();
      const descLower = (f.description || "").toLowerCase();
      return (
        titleLower.includes(nisLower) ||
        titleLower.includes(nameLower) ||
        descLower.includes(nisLower) ||
        descLower.includes(nameLower) ||
        (f.userRole === "ORTU" && f.pageUrl?.startsWith("/ortu"))
      );
    });
  }, [selectedSantri, feedbackList]);

  const disciplineStatus = useMemo(
    () => (selectedSantri ? getSantriDisciplineStatus(selectedSantri.currentScore, settings) : null),
    [selectedSantri, settings]
  );

  const waContactUrl = useMemo(() => {
    if (!selectedSantri) return "https://wa.me/6281234567890";
    const baseNumber = selectedSantri.gender === "Putri" ? "6281234567891" : "6281234567890";
    const msg = `Assalamu'alaikum Pengasuhan, saya wali dari ${selectedSantri.name} (${selectedSantri.class}).`;
    return `https://wa.me/${baseNumber}?text=${encodeURIComponent(msg)}`;
  }, [selectedSantri]);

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
    childFeedbacks,
    disciplineStatus,
    waContactUrl
  };
}
