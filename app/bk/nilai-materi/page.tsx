"use client";

import React, { useState, useMemo } from "react";
import {
  BookMarked,
  Save,
  Plus,
  Trash2,
  Search,
  Sliders,
  RotateCcw,
  CheckCircle2,
  Loader2,
  Edit3
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { NilaiMateriConfigItem, DEFAULT_NILAI_MATERI_CONFIG } from "@/lib/mock-data";

function getPredikat(nilai: number): { label: string; cls: string } {
  if (nilai >= 90) return { label: "Mumtaz", cls: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]" };
  if (nilai >= 80) return { label: "Jayyid Jiddan", cls: "bg-[#E8F0EC] text-[#1B4D3E] border-[#1B4D3E]/30" };
  if (nilai >= 70) return { label: "Jayyid", cls: "bg-[#FAF7EE] text-[#A8833E] border-[#C5A059]/40" };
  if (nilai >= 60) return { label: "Maqbul", cls: "bg-amber-50 text-amber-700 border-amber-200" };
  return { label: "Perlu Binaan", cls: "bg-rose-50 text-rose-700 border-rose-200" };
}

export default function BkNilaiMateriPage() {
  const {
    accessibleSantriList,
    currentUser,
    activeRole,
    settings,
    nilaiMateriConfig,
    nilaiMateriList,
    updateNilaiMateriConfig,
    saveNilaiMateriBatch,
    deleteNilaiMateri,
    showToast
  } = useMizan();

  const [activeTab, setActiveTab] = useState<"input" | "custom">("input");
  const [searchSantri, setSearchSantri] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [selectedSantriId, setSelectedSantriId] = useState("");
  const [semester, setSemester] = useState(settings?.activeSemester || "Ganjil 2026/2027");
  const [scores, setScores] = useState<Record<string, { nilai: string; catatan: string }>>({});
  const [isSavingScores, setIsSavingScores] = useState(false);

  const [draftConfig, setDraftConfig] = useState<NilaiMateriConfigItem[]>(DEFAULT_NILAI_MATERI_CONFIG);
  const [newSubInputs, setNewSubInputs] = useState<Record<string, string>>({});
  const [newMateriName, setNewMateriName] = useState("");
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  const [rekapSearch, setRekapSearch] = useState("");
  const [syncedSemester, setSyncedSemester] = useState(settings?.activeSemester || "");

  if (settings?.activeSemester && settings.activeSemester !== syncedSemester) {
    setSyncedSemester(settings.activeSemester);
    setSemester(settings.activeSemester);
  }

  const activeConfig = useMemo(() => {
    return nilaiMateriConfig && nilaiMateriConfig.length > 0 ? nilaiMateriConfig : DEFAULT_NILAI_MATERI_CONFIG;
  }, [nilaiMateriConfig]);

  const activeConfigJson = JSON.stringify(activeConfig);
  const [syncedConfigJson, setSyncedConfigJson] = useState(activeConfigJson);
  if (activeConfigJson !== syncedConfigJson) {
    const isConfigDirty = JSON.stringify(draftConfig) !== syncedConfigJson;
    setSyncedConfigJson(activeConfigJson);
    if (!isConfigDirty) {
      setDraftConfig(activeConfig.map((m) => ({ ...m, subMateri: [...m.subMateri] })));
    }
  }

  const userGender = currentUser?.gender;

  const santriOptions = useMemo(() => {
    let list = accessibleSantriList || [];
    if (activeRole !== "SUPER_ADMIN" && (userGender === "Putra" || userGender === "Putri")) {
      list = list.filter((s) => s.gender === userGender);
    }
    if (classFilter !== "ALL") {
      list = list.filter((s) => s.class === classFilter);
    }
    if (searchSantri.trim()) {
      const q = searchSantri.toLowerCase();
      list = list.filter(
        (s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || s.class.toLowerCase().includes(q)
      );
    }
    return list;
  }, [accessibleSantriList, activeRole, userGender, classFilter, searchSantri]);

  const classListOptions = useMemo(() => {
    const set = new Set<string>();
    (accessibleSantriList || []).forEach((s) => {
      if (s.class) set.add(s.class);
    });
    return Array.from(set).sort();
  }, [accessibleSantriList]);

  const selectedSantri = useMemo(
    () => (accessibleSantriList || []).find((s) => s.id === selectedSantriId) || null,
    [accessibleSantriList, selectedSantriId]
  );

  const buildScoresFromServer = (sId: string, sem: string) => {
    if (!sId) return {};
    const existing = (nilaiMateriList || []).filter(
      (n) => n.santriId === sId && (!sem || n.semester === sem)
    );
    const nextScores: Record<string, { nilai: string; catatan: string }> = {};
    activeConfig.forEach((m) => {
      m.subMateri.forEach((sub) => {
        const key = `${m.name}::${sub}`;
        const found = existing.find((e) => e.materi === m.name && e.subMateri === sub);
        nextScores[key] = {
          nilai: found ? String(found.nilai) : "",
          catatan: found?.catatan || ""
        };
      });
    });
    return nextScores;
  };

  const serverScores = buildScoresFromServer(selectedSantriId, semester);
  const serverScoresJson = JSON.stringify(serverScores);
  const [syncedScoresMeta, setSyncedScoresMeta] = useState({
    selectedSantriId: "",
    semester: "",
    serverScoresJson: "{}"
  });

  if (
    selectedSantriId !== syncedScoresMeta.selectedSantriId ||
    semester !== syncedScoresMeta.semester ||
    serverScoresJson !== syncedScoresMeta.serverScoresJson
  ) {
    const selectionChanged =
      selectedSantriId !== syncedScoresMeta.selectedSantriId ||
      semester !== syncedScoresMeta.semester;
    const isScoresDirty = JSON.stringify(scores) !== syncedScoresMeta.serverScoresJson;
    setSyncedScoresMeta({ selectedSantriId, semester, serverScoresJson });
    if (selectionChanged || !isScoresDirty) {
      setScores(serverScores);
    }
  }

  const handleSaveScores = async () => {
    if (!selectedSantri) {
      showToast("Pilih santri terlebih dahulu", "error");
      return;
    }
    const items: Array<{ materi: string; subMateri: string; nilai: number; catatan?: string }> = [];
    activeConfig.forEach((m) => {
      m.subMateri.forEach((sub) => {
        const key = `${m.name}::${sub}`;
        const entry = scores[key];
        if (entry && entry.nilai.trim() !== "") {
          const num = parseFloat(entry.nilai);
          if (!Number.isNaN(num)) {
            items.push({
              materi: m.name,
              subMateri: sub,
              nilai: Math.max(0, Math.min(100, num)),
              catatan: entry.catatan?.trim() || ""
            });
          }
        }
      });
    });

    if (items.length === 0) {
      showToast("Isi minimal satu nilai sub materi", "error");
      return;
    }

    setIsSavingScores(true);
    await saveNilaiMateriBatch({
      santriId: selectedSantri.id,
      santriName: selectedSantri.name,
      santriClass: selectedSantri.class,
      gender: selectedSantri.gender,
      semester,
      items
    });
    setIsSavingScores(false);
  };

  const handleAddSubMateri = (materiId: string) => {
    const val = (newSubInputs[materiId] || "").trim();
    if (!val) return;
    setDraftConfig((prev) =>
      prev.map((m) => (m.id === materiId ? { ...m, subMateri: [...m.subMateri, val] } : m))
    );
    setNewSubInputs((prev) => ({ ...prev, [materiId]: "" }));
  };

  const handleUpdateSubMateri = (materiId: string, subIdx: number, val: string) => {
    setDraftConfig((prev) =>
      prev.map((m) =>
        m.id === materiId
          ? { ...m, subMateri: m.subMateri.map((s, i) => (i === subIdx ? val : s)) }
          : m
      )
    );
  };

  const handleRemoveSubMateri = (materiId: string, subIdx: number) => {
    setDraftConfig((prev) =>
      prev.map((m) =>
        m.id === materiId
          ? { ...m, subMateri: m.subMateri.filter((_, i) => i !== subIdx) }
          : m
      )
    );
  };

  const handleAddMateri = () => {
    const name = newMateriName.trim();
    if (!name) return;
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;
    setDraftConfig((prev) => [...prev, { id, name, subMateri: ["Materi Pokok"] }]);
    setNewMateriName("");
  };

  const handleSaveConfig = async () => {
    setIsSavingConfig(true);
    await updateNilaiMateriConfig(draftConfig);
    setIsSavingConfig(false);
  };

  const filteredRekap = useMemo(() => {
    let list = nilaiMateriList || [];
    if (activeRole !== "SUPER_ADMIN" && (userGender === "Putra" || userGender === "Putri")) {
      list = list.filter((n) => n.gender === userGender);
    }
    if (rekapSearch.trim()) {
      const q = rekapSearch.toLowerCase();
      list = list.filter(
        (n) =>
          n.santriName.toLowerCase().includes(q) ||
          n.materi.toLowerCase().includes(q) ||
          n.subMateri.toLowerCase().includes(q) ||
          n.santriClass.toLowerCase().includes(q)
      );
    }
    return list;
  }, [nilaiMateriList, activeRole, userGender, rekapSearch]);

  return (
    <RoleShell>
      <div className="space-y-4 pb-24 max-w-6xl mx-auto">
        <Card className="p-4 sm:p-6 bg-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#E8F0EC] text-[#1B4D3E] flex items-center justify-center border border-[#1B4D3E]/20">
                <BookMarked className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-xl font-bold text-[#172033]">
                  Nilai Materi & Sub Materi Rapor
                </h1>
                <p className="text-xs text-[#64748B]">
                  Input nilai Ibadah, Bahasa, Pidato & Kepramukaan serta kustomisasi sub materi oleh Guru BK
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-[#F4F6F8] p-1 rounded-xl border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setActiveTab("input")}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "input"
                    ? "bg-[#1B4D3E] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#172033]"
                }`}
              >
                Input Nilai
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("custom")}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "custom"
                    ? "bg-[#1B4D3E] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#172033]"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Kustom Sub Materi</span>
              </button>
            </div>
          </div>

          {activeTab === "input" ? (
            <div className="space-y-4 pt-2 border-t border-[#E2E8F0]">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                    Cari Santri (Nama / NIS)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchSantri}
                      onChange={(e) => setSearchSantri(e.target.value)}
                      placeholder="Ketik nama atau NIS..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                    Filter Kelas
                  </label>
                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-white focus:border-[#1B4D3E] outline-none"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {classListOptions.map((cls) => (
                      <option key={cls} value={cls}>
                        Kelas {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#64748B] mb-1">
                    Semester Rapor
                  </label>
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="Ganjil 2026/2027"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E2E8F0] focus:border-[#1B4D3E] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1.5">
                  Pilih Santri ({santriOptions.length} tersedia)
                </label>
                <select
                  value={selectedSantriId}
                  onChange={(e) => setSelectedSantriId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] focus:border-[#1B4D3E] outline-none"
                >
                  <option value="">-- Pilih Santri untuk Input Nilai --</option>
                  {santriOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.nis}) — Kelas {s.class} ({s.gender})
                    </option>
                  ))}
                </select>
              </div>

              {selectedSantri && (
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="flex items-center gap-3">
                      <Avatar src={selectedSantri.avatarUrl} initials={selectedSantri.avatar || selectedSantri.name.slice(0, 2).toUpperCase()} size="sm" />
                      <div>
                        <p className="text-sm font-bold text-[#172033]">{selectedSantri.name}</p>
                        <p className="text-[11px] text-[#64748B]">
                          NIS {selectedSantri.nis} • Kelas {selectedSantri.class} • {selectedSantri.gender}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSavingScores}
                      onClick={handleSaveScores}
                      className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingScores ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Simpan Nilai</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {activeConfig.map((materi) => (
                      <div
                        key={materi.id}
                        className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3"
                      >
                        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
                          <h2 className="text-sm font-bold text-[#1B4D3E] uppercase tracking-wide">
                            {materi.name}
                          </h2>
                          <span className="text-[11px] font-semibold text-[#64748B]">
                            {materi.subMateri.length} Sub Materi
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {materi.subMateri.map((sub) => {
                            const key = `${materi.name}::${sub}`;
                            const entry = scores[key] || { nilai: "", catatan: "" };
                            const numVal = parseFloat(entry.nilai);
                            const hasNum = entry.nilai.trim() !== "" && !Number.isNaN(numVal);
                            const pred = hasNum ? getPredikat(numVal) : null;

                            return (
                              <div key={key} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#172033]">{sub}</span>
                                  {pred && (
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pred.cls}`}>
                                      {pred.label}
                                    </span>
                                  )}
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="0.5"
                                    placeholder="Nilai (0-100)"
                                    value={entry.nilai}
                                    onChange={(e) =>
                                      setScores((prev) => ({
                                        ...prev,
                                        [key]: { ...entry, nilai: e.target.value }
                                      }))
                                    }
                                    className="col-span-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-[#CBD5E1] bg-white focus:border-[#1B4D3E] outline-none"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Catatan (opsional)"
                                    value={entry.catatan}
                                    onChange={(e) =>
                                      setScores((prev) => ({
                                        ...prev,
                                        [key]: { ...entry, catatan: e.target.value }
                                      }))
                                    }
                                    className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white focus:border-[#1B4D3E] outline-none"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 pt-2 border-t border-[#E2E8F0]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs text-[#64748B]">
                  Tambah, ubah, atau hapus materi & sub materi penilaian rapor sesuai kebutuhan pengasuhan.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftConfig(DEFAULT_NILAI_MATERI_CONFIG.map((m) => ({ ...m, subMateri: [...m.subMateri] })))}
                    className="px-3 py-2 rounded-xl bg-[#F1F5F9] text-[#475569] text-xs font-bold hover:bg-[#E2E8F0] flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Default</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingConfig}
                    onClick={handleSaveConfig}
                    className="px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>Simpan Struktur</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draftConfig.map((materi) => (
                  <div key={materi.id} className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={materi.name}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev.map((m) => (m.id === materi.id ? { ...m, name: e.target.value } : m))
                          )
                        }
                        className="flex-1 px-3 py-1.5 text-sm font-bold text-[#1B4D3E] bg-white rounded-xl border border-[#CBD5E1] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setDraftConfig((prev) => prev.filter((m) => m.id !== materi.id))}
                        className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Hapus Materi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {materi.subMateri.map((sub, idx) => (
                        <div key={`${materi.id}-${idx}`} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={sub}
                            onChange={(e) => handleUpdateSubMateri(materi.id, idx, e.target.value)}
                            className="flex-1 px-3 py-1.5 text-xs bg-white rounded-lg border border-[#E2E8F0] outline-none focus:border-[#1B4D3E]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveSubMateri(materi.id, idx)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newSubInputs[materi.id] || ""}
                        onChange={(e) =>
                          setNewSubInputs((prev) => ({ ...prev, [materi.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSubMateri(materi.id);
                          }
                        }}
                        placeholder="Tambah sub materi baru..."
                        className="flex-1 px-3 py-1.5 text-xs bg-white rounded-lg border border-dashed border-[#94A3B8] outline-none focus:border-[#1B4D3E]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSubMateri(materi.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#E8F0EC] text-[#1B4D3E] text-xs font-bold hover:bg-[#d7e6de] flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newMateriName}
                  onChange={(e) => setNewMateriName(e.target.value)}
                  placeholder="Nama materi baru (opsional)..."
                  className="flex-1 max-w-sm px-3.5 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white outline-none focus:border-[#1B4D3E]"
                />
                <button
                  type="button"
                  onClick={handleAddMateri}
                  className="px-4 py-2 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/40 text-[#A8833E] text-xs font-bold hover:bg-[#f3ecd8] flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Materi</span>
                </button>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-6 bg-white space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#172033]">
                Rekap Nilai Materi Tersimpan ({filteredRekap.length})
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Nilai ini otomatis terlampir pada PDF Rapor Santri
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rekapSearch}
                onChange={(e) => setRekapSearch(e.target.value)}
                placeholder="Cari santri / materi..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-[#E2E8F0] outline-none focus:border-[#1B4D3E]"
              />
            </div>
          </div>

          {filteredRekap.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]">
              Belum ada nilai materi yang tersimpan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] text-[#64748B] uppercase">
                    <th className="py-2 pr-3">Santri</th>
                    <th className="py-2 pr-3">Materi</th>
                    <th className="py-2 pr-3">Sub Materi</th>
                    <th className="py-2 pr-3">Nilai</th>
                    <th className="py-2 pr-3">Predikat</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRekap.slice(0, 60).map((item) => (
                    <tr key={item.id} className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC]">
                      <td className="py-2.5 pr-3">
                        <p className="font-bold text-[#172033]">{item.santriName}</p>
                        <p className="text-[10px] text-[#64748B]">
                          Kelas {item.santriClass} • {item.semester}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#1B4D3E]">{item.materi}</td>
                      <td className="py-2.5 pr-3 text-[#334155]">{item.subMateri}</td>
                      <td className="py-2.5 pr-3 font-bold text-[#172033]">{item.nilai}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getPredikat(item.nilai).cls}`}>
                          {item.predikat}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("input");
                            setSelectedSantriId(item.santriId);
                            if (item.semester) setSemester(item.semester);
                          }}
                          className="p-1.5 rounded-lg text-[#1B4D3E] hover:bg-[#E8F0EC] cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteNilaiMateri(item.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </RoleShell>
  );
}
