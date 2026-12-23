"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  CalendarCheck,
  GraduationCap,
  Download,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Award,
  Activity,
  WifiOff,
  CheckCircle2,
  ArrowUpDown,
  Flame,
  BookOpen
} from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { Card, CardSub } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { formatScore, formatScoreWithSign } from "@/lib/mock-data";
import {
  AnalyticsEwsResponse,
  ClassAnalyticsRow,
  computeLocalAnalyticsEws,
  EwsSantriItem
} from "@/lib/analytics-types";
import { exportAnalyticsEwsExcel } from "@/lib/analytics-export";
import { loadOfflineSnapshot, saveOfflineSnapshot } from "@/lib/offline-queue";

interface AnalyticsEwsViewProps {
  mode?: "ALL" | "PENGASUHAN" | "KMI" | "GURU";
  title?: string;
  subtitle?: string;
}

const PAGE_SIZE = 20;

export function AnalyticsEwsView({
  mode = "ALL",
  title = "Analitik Tren & Early Warning System (EWS)",
  subtitle = "Deteksi dini risiko SP akhlak, tren kehadiran sholat 7 waktu, dan kelayakan ujian KMI"
}: AnalyticsEwsViewProps) {
  const {
    activeRole,
    currentUser,
    accessibleSantriList,
    santriList,
    classList,
    kelasList,
    absensiList,
    penilaianList,
    kmiAbsensiList,
    kesehatanList,
    perizinanList,
    settings,
    isOnline,
    getAuthHeaders,
    showToast
  } = useMizan();

  const canSwitchGender = activeRole === "SUPER_ADMIN" || activeRole === "KMI";
  const lockedGender =
    !canSwitchGender && (currentUser?.gender === "Putra" || currentUser?.gender === "Putri")
      ? currentUser.gender
      : "ALL";

  const [days, setDays] = useState<14 | 30 | 60 | 90>(30);
  const [genderFilter, setGenderFilter] = useState<"ALL" | "Putra" | "Putri">(
    lockedGender === "Putra" || lockedGender === "Putri" ? lockedGender : "ALL"
  );
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [serverData, setServerData] = useState<AnalyticsEwsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [usingLocalFallback, setUsingLocalFallback] = useState<boolean>(false);

  const [chartTab, setChartTab] = useState<"ATTENDANCE" | "DISCIPLINE">("ATTENDANCE");
  const [activeTrendIdx, setActiveTrendIdx] = useState<number>(-1);

  const [riskTab, setRiskTab] = useState<"AT_RISK" | "KRITIS" | "TINGGI" | "WASPADA" | "ALL">("AT_RISK");
  const [domainFilter, setDomainFilter] = useState<"ALL" | "AKHLAK" | "SHOLAT" | "KMI" | "OTHER">(
    mode === "KMI" ? "KMI" : "ALL"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [classSortKey, setClassSortKey] = useState<
    "className" | "avgAkhlakScore" | "sholatPct" | "kmiPct" | "criticalCount" | "examRiskCount"
  >("criticalCount");
  const [classSortDir, setClassSortDir] = useState<"asc" | "desc">("desc");

  const effectiveGender: "ALL" | "Putra" | "Putri" = canSwitchGender
    ? genderFilter
    : lockedGender === "Putra" || lockedGender === "Putri"
    ? lockedGender
    : "ALL";

  const scopedSantriForLocal = activeRole === "KMI" || activeRole === "SUPER_ADMIN" ? santriList : accessibleSantriList;

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    classList.forEach((c) => {
      if (effectiveGender === "ALL" || c.gender === effectiveGender) set.add(c.name);
    });
    scopedSantriForLocal.forEach((s) => {
      if (effectiveGender === "ALL" || s.gender === effectiveGender) set.add(s.class);
    });
    if (set.size > 0) return Array.from(set).sort();
    return kelasList;
  }, [classList, scopedSantriForLocal, kelasList, effectiveGender]);

  const effectiveClass = classFilter !== "ALL" && availableClasses.includes(classFilter) ? classFilter : "ALL";

  const fetchAnalytics = useCallback(async () => {
    const cacheKey = `analytics_ews_${days}_${effectiveGender}_${effectiveClass}`;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      const cached = await loadOfflineSnapshot(cacheKey);
      if (cached?.data) {
        setServerData(cached.data as unknown as AnalyticsEwsResponse);
        setUsingLocalFallback(true);
        return;
      }
      setServerData(null);
      setUsingLocalFallback(true);
      return;
    }

    setIsLoading(true);
    try {
      const qs = new URLSearchParams({
        days: String(days),
        gender: effectiveGender,
        class: effectiveClass
      });
      const res = await fetch(`/api/analytics/ews?${qs.toString()}`, {
        headers: getAuthHeaders(false),
        credentials: "include"
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as AnalyticsEwsResponse;
      if (json && json.success) {
        setServerData(json);
        setUsingLocalFallback(false);
        void saveOfflineSnapshot(cacheKey, json as unknown as Record<string, unknown>);
      } else {
        throw new Error("Invalid response");
      }
    } catch {
      const cached = await loadOfflineSnapshot(cacheKey);
      if (cached?.data) {
        setServerData(cached.data as unknown as AnalyticsEwsResponse);
      } else {
        setServerData(null);
      }
      setUsingLocalFallback(true);
    } finally {
      setIsLoading(false);
    }
  }, [days, effectiveGender, effectiveClass, getAuthHeaders]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const localFallbackData = useMemo(
    () =>
      computeLocalAnalyticsEws({
        days,
        gender: effectiveGender,
        classFilter: effectiveClass,
        santriList: scopedSantriForLocal,
        absensiList,
        penilaianList,
        kmiAbsensiList,
        kesehatanList,
        perizinanList,
        settings
      }),
    [
      days,
      effectiveGender,
      effectiveClass,
      scopedSantriForLocal,
      absensiList,
      penilaianList,
      kmiAbsensiList,
      kesehatanList,
      perizinanList,
      settings
    ]
  );

  const data: AnalyticsEwsResponse = serverData || localFallbackData;
  const { summary, dailyTrends, classAnalytics, prayerBreakdown, topViolationCategories, ewsList } = data;

  const selectedTrendPoint = useMemo(() => {
    if (dailyTrends.length === 0) return null;
    if (activeTrendIdx >= 0 && activeTrendIdx < dailyTrends.length) {
      return dailyTrends[activeTrendIdx];
    }
    return dailyTrends[dailyTrends.length - 1];
  }, [dailyTrends, activeTrendIdx]);

  const sortedClassAnalytics = useMemo(() => {
    const list = [...classAnalytics];
    list.sort((a, b) => {
      let cmp = 0;
      if (classSortKey === "className") {
        cmp = a.className.localeCompare(b.className);
      } else if (classSortKey === "criticalCount") {
        cmp = a.criticalCount + a.highRiskCount - (b.criticalCount + b.highRiskCount);
      } else {
        cmp = a[classSortKey] - b[classSortKey];
      }
      return classSortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [classAnalytics, classSortKey, classSortDir]);

  const toggleClassSort = (key: typeof classSortKey) => {
    if (classSortKey === key) {
      setClassSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setClassSortKey(key);
      setClassSortDir(key === "className" ? "asc" : "desc");
    }
  };

  const filteredEws = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ewsList.filter((item) => {
      if (riskTab === "AT_RISK" && item.riskLevel === "AMAN") return false;
      if (riskTab === "KRITIS" && item.riskLevel !== "KRITIS") return false;
      if (riskTab === "TINGGI" && item.riskLevel !== "TINGGI") return false;
      if (riskTab === "WASPADA" && item.riskLevel !== "WASPADA") return false;

      if (domainFilter === "AKHLAK" && !item.triggers.some((t) => t.domain === "AKHLAK")) return false;
      if (domainFilter === "SHOLAT" && !item.triggers.some((t) => t.domain === "SHOLAT")) return false;
      if (domainFilter === "KMI" && !item.triggers.some((t) => t.domain === "KMI")) return false;
      if (
        domainFilter === "OTHER" &&
        !item.triggers.some((t) => t.domain === "KESEHATAN" || t.domain === "PERIZINAN")
      ) {
        return false;
      }

      if (q) {
        const hay = `${item.name} ${item.nis} ${item.class} ${item.asrama} ${item.triggers.map((t) => t.label).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ewsList, riskTab, domainFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredEws.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEws = useMemo(
    () => filteredEws.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredEws, safePage]
  );

  const weakestPrayer = useMemo(() => {
    const withData = prayerBreakdown.filter((p) => p.total > 0);
    if (withData.length === 0) return null;
    return withData.reduce((min, cur) => (cur.pct < min.pct ? cur : min), withData[0]);
  }, [prayerBreakdown]);

  const maxViolationCount = useMemo(() => {
    if (topViolationCategories.length === 0) return 1;
    return Math.max(1, ...topViolationCategories.map((v) => v.count));
  }, [topViolationCategories]);

  const maxDisciplineCount = useMemo(() => {
    if (dailyTrends.length === 0) return 4;
    return Math.max(4, ...dailyTrends.map((d) => Math.max(d.hasanahCount, d.sayyiahCount)));
  }, [dailyTrends]);

  const handleExport = () => {
    exportAnalyticsEwsExcel(data, `${effectiveGender}_${effectiveClass}`);
    showToast("Laporan Analitik & EWS diunduh (.xlsx)", "success");
  };

  const getSantriProfileHref = (item: EwsSantriItem) => {
    if (mode === "KMI" || activeRole === "KMI") {
      return `/kmi/santri/detail?id=${encodeURIComponent(item.santriId)}`;
    }
    if (activeRole === "PENGASUHAN") {
      return `/bk/santri/${item.santriId}`;
    }
    return `/guru/santri/${item.santriId}`;
  };

  const getActionHref = () => {
    if (mode === "KMI" || activeRole === "KMI") return "/kmi/penilaian";
    if (activeRole === "PENGASUHAN") return "/bk/penilaian";
    if (activeRole === "GURU") return "/guru/input-penilaian";
    return "/admin/rapor";
  };

  const getActionLabel = () => {
    if (mode === "KMI" || activeRole === "KMI") return "Catat KMI";
    if (activeRole === "PENGASUHAN" || activeRole === "GURU") return "Catat Sikap";
    return "Rapor";
  };

  const renderRiskBadge = (level: EwsSantriItem["riskLevel"], score: number) => {
    if (level === "KRITIS") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
          <ShieldAlert className="w-3 h-3" />
          KRITIS • {score}
        </span>
      );
    }
    if (level === "TINGGI") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-orange-100 dark:bg-orange-950/70 text-orange-800 dark:text-orange-300 border border-orange-300 dark:border-orange-800">
          <AlertTriangle className="w-3 h-3" />
          TINGGI • {score}
        </span>
      );
    }
    if (level === "WASPADA") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
          <Activity className="w-3 h-3" />
          WASPADA • {score}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 className="w-3 h-3" />
        AMAN • {score}
      </span>
    );
  };

  const renderDeltaPill = (value: number, suffix = "%", invertGood = false) => {
    const isPositive = value > 0;
    const isZero = value === 0;
    const isGood = isZero ? true : invertGood ? !isPositive : isPositive;
    const formatted = `${isPositive ? "+" : ""}${suffix === "%" ? value.toFixed(1) : value}${suffix}`;
    return (
      <span
        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono ${
          isZero
            ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            : isGood
            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
            : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
        }`}
      >
        {!isZero && (isPositive ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />)}
        {formatted}
      </span>
    );
  };

  const svgWidth = 760;
  const svgHeight = 220;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 28;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const buildPolyline = (getter: (d: (typeof dailyTrends)[number]) => number, hasData: (d: (typeof dailyTrends)[number]) => boolean) => {
    if (dailyTrends.length === 0) return "";
    const stepX = dailyTrends.length > 1 ? plotW / (dailyTrends.length - 1) : plotW;
    return dailyTrends
      .map((d, idx) => {
        const x = padLeft + idx * stepX;
        const val = hasData(d) ? Math.max(0, Math.min(100, getter(d))) : 0;
        const y = padTop + plotH - (val / 100) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const sholatPoints = buildPolyline((d) => d.sholatPct, (d) => d.sholatTotal > 0);
  const kmiPoints = buildPolyline((d) => d.kmiPct, (d) => d.kmiTotal > 0);
  const sholatAreaPoints =
    sholatPoints && dailyTrends.length > 1
      ? `${padLeft},${padTop + plotH} ${sholatPoints} ${(padLeft + plotW).toFixed(1)},${padTop + plotH}`
      : "";

  const totalAtRisk = summary.ewsCriticalCount + summary.ewsHighCount + summary.ewsWatchCount;

  return (
    <div className="w-full space-y-5 pb-32">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-serif font-black text-[#172033] dark:text-slate-100">
              {title}
            </h1>
            {usingLocalFallback || !isOnline ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                <WifiOff className="w-3 h-3" />
                Kalkulasi Lokal (Offline)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <Activity className="w-3 h-3" />
                Live • {summary.startDate} s.d. {summary.endDate}
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl p-1 bg-[#EEF2F6] dark:bg-slate-800">
            {([14, 30, 60, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDays(d);
                  setActiveTrendIdx(-1);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  days === d
                    ? "bg-[#1B4D3E] text-white shadow-xs"
                    : "text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-slate-100"
                }`}
              >
                {d}H
              </button>
            ))}
          </div>

          {canSwitchGender && (
            <div className="inline-flex rounded-xl p-1 bg-[#EEF2F6] dark:bg-slate-800">
              {(["ALL", "Putra", "Putri"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGenderFilter(g);
                    setClassFilter("ALL");
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    genderFilter === g
                      ? "bg-white dark:bg-slate-700 text-[#1B4D3E] dark:text-emerald-300 shadow-xs"
                      : "text-[#64748B] dark:text-slate-400"
                  }`}
                >
                  {g === "ALL" ? "Semua" : g}
                </button>
              ))}
            </div>
          )}

          <select
            aria-label="Filter Kelas Analitik"
            value={effectiveClass}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#1B4D3E]"
          >
            <option value="ALL">Semua Kelas</option>
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void fetchAnalytics()}
            disabled={isLoading}
            className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#1B4D3E] dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
            aria-label="Muat Ulang Analitik"
            title="Muat ulang data analitik"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm hover:bg-[#153e32] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <CardSub className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Peringatan Dini (EWS)</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black font-mono text-rose-600 dark:text-rose-400">
              {summary.ewsCriticalCount + summary.ewsHighCount}
            </span>
            <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
              prioritas / {summary.totalSantri}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
            <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
              Kritis: {summary.ewsCriticalCount}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
              Tinggi: {summary.ewsHighCount}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
              Waspada: {summary.ewsWatchCount}
            </span>
          </div>
        </CardSub>

        <CardSub className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Kehadiran Sholat</span>
            <CalendarCheck className="w-4 h-4 text-[#1B4D3E] dark:text-emerald-400" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black font-mono text-[#065F46] dark:text-emerald-400">
              {summary.sholatAttendancePct.toFixed(1)}%
            </span>
            {renderDeltaPill(summary.deltaVsPrevPeriod.sholatPctDelta, "%")}
          </div>
          <p className="text-[10px] text-[#64748B] dark:text-slate-400">
            Alpa sholat periode ini: <strong className="text-rose-600 dark:text-rose-400">{summary.periodAlpaSholat}</strong> sesi
          </p>
        </CardSub>

        <CardSub className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tren Sikap Akhlak</span>
            <Award className="w-4 h-4 text-[#A8833E]" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black font-mono text-[#172033] dark:text-slate-100">
              {formatScore(summary.avgAkhlakScore)}
            </span>
            {renderDeltaPill(summary.deltaVsPrevPeriod.sayyiahDelta, " sayyi'ah", true)}
          </div>
          <p className="text-[10px] text-[#64748B] dark:text-slate-400">
            <span className="text-emerald-700 dark:text-emerald-400 font-bold">+{summary.periodHasanahCount} Hasanah</span>
            {" • "}
            <span className="text-rose-600 dark:text-rose-400 font-bold">-{summary.periodSayyiahCount} Sayyi&apos;ah</span>
            {" • "}
            <span>{summary.scoreDropAlertCount} skor turun tajam</span>
          </p>
        </CardSub>

        <CardSub className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[#64748B] dark:text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Risiko Ujian KMI</span>
            <GraduationCap className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black font-mono text-amber-700 dark:text-amber-400">
              {summary.examRiskCount}
            </span>
            {renderDeltaPill(summary.deltaVsPrevPeriod.kmiPctDelta, "%")}
          </div>
          <p className="text-[10px] text-[#64748B] dark:text-slate-400">
            Hadir KBM: <strong>{summary.kmiAttendancePct.toFixed(1)}%</strong> • Rata Skor KMI: <strong>{formatScore(summary.avgKmiScore)}</strong>
          </p>
        </CardSub>
      </div>

      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2EBF4] dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-bold text-[#172033] dark:text-slate-100 uppercase tracking-wider">
              Grafik Tren Harian ({days} Hari Terakhir)
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Klik atau arahkan kursor pada titik tanggal untuk melihat detail capaian harian
            </p>
          </div>

          <div role="tablist" aria-label="Mode Grafik Tren" className="flex items-center gap-1 border-b border-transparent">
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === "ATTENDANCE"}
              onClick={() => setChartTab("ATTENDANCE")}
              className={`px-3 py-1.5 text-xs font-bold transition-colors border-b-2 cursor-pointer ${
                chartTab === "ATTENDANCE"
                  ? "border-[#1B4D3E] dark:border-emerald-400 text-[#1B4D3E] dark:text-emerald-400"
                  : "border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#172033]"
              }`}
            >
              Kehadiran Sholat & KBM (%)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === "DISCIPLINE"}
              onClick={() => setChartTab("DISCIPLINE")}
              className={`px-3 py-1.5 text-xs font-bold transition-colors border-b-2 cursor-pointer ${
                chartTab === "DISCIPLINE"
                  ? "border-[#1B4D3E] dark:border-emerald-400 text-[#1B4D3E] dark:text-emerald-400"
                  : "border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#172033]"
              }`}
            >
              Hasanah vs Sayyi&apos;ah
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full min-w-[540px] h-56 select-none"
            role="img"
            aria-label={chartTab === "ATTENDANCE" ? "Grafik tren persentase kehadiran sholat dan KMI" : "Grafik tren harian hasanah dan sayyiah"}
          >
            {chartTab === "ATTENDANCE" ? (
              <>
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = padTop + plotH - (tick / 100) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke={tick === 75 ? "#D97706" : "currentColor"}
                        strokeOpacity={tick === 75 ? 0.5 : 0.12}
                        strokeDasharray={tick === 75 ? "4 4" : undefined}
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 6}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="9"
                        fill="currentColor"
                        opacity="0.55"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}
                {sholatAreaPoints && (
                  <polygon points={sholatAreaPoints} fill="#1B4D3E" fillOpacity="0.12" />
                )}
                {sholatPoints && (
                  <polyline
                    fill="none"
                    stroke="#1B4D3E"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={sholatPoints}
                  />
                )}
                {kmiPoints && (
                  <polyline
                    fill="none"
                    stroke="#C5A059"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={kmiPoints}
                  />
                )}
                {dailyTrends.map((d, idx) => {
                  const stepX = dailyTrends.length > 1 ? plotW / (dailyTrends.length - 1) : plotW;
                  const x = padLeft + idx * stepX;
                  const ySholat = padTop + plotH - ((d.sholatTotal > 0 ? d.sholatPct : 0) / 100) * plotH;
                  const yKmi = padTop + plotH - ((d.kmiTotal > 0 ? d.kmiPct : 0) / 100) * plotH;
                  const isActive = selectedTrendPoint?.date === d.date;
                  const labelStep = days <= 14 ? 2 : days <= 30 ? 4 : days <= 60 ? 8 : 12;
                  return (
                    <g
                      key={d.date}
                      onMouseEnter={() => setActiveTrendIdx(idx)}
                      onClick={() => setActiveTrendIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x - Math.max(6, stepX / 2)}
                        y={padTop}
                        width={Math.max(12, stepX)}
                        height={plotH}
                        fill="transparent"
                      />
                      {isActive && (
                        <line
                          x1={x}
                          y1={padTop}
                          x2={x}
                          y2={padTop + plotH}
                          stroke="#1B4D3E"
                          strokeOpacity="0.3"
                          strokeWidth="1.5"
                        />
                      )}
                      {d.sholatTotal > 0 && (
                        <circle
                          cx={x}
                          cy={ySholat}
                          r={isActive ? 4.5 : 2.5}
                          fill="#1B4D3E"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      )}
                      {d.kmiTotal > 0 && (
                        <circle
                          cx={x}
                          cy={yKmi}
                          r={isActive ? 4.2 : 2.3}
                          fill="#C5A059"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      )}
                      {(idx % labelStep === 0 || idx === dailyTrends.length - 1) && (
                        <text
                          x={x}
                          y={svgHeight - 8}
                          textAnchor="middle"
                          fontSize="9"
                          fill="currentColor"
                          opacity={isActive ? "1" : "0.6"}
                          fontWeight={isActive ? "700" : "500"}
                        >
                          {d.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            ) : (
              <>
                {[0, 0.5, 1].map((frac) => {
                  const val = Math.round(maxDisciplineCount * frac);
                  const y = padTop + plotH - frac * plotH;
                  return (
                    <g key={frac}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.12"
                        strokeWidth="1"
                      />
                      <text x={padLeft - 6} y={y + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.55">
                        {val}
                      </text>
                    </g>
                  );
                })}
                {dailyTrends.map((d, idx) => {
                  const slotW = plotW / Math.max(1, dailyTrends.length);
                  const xCenter = padLeft + idx * slotW + slotW / 2;
                  const barW = Math.max(2.5, Math.min(8, slotW * 0.34));
                  const hHasanah = (d.hasanahCount / maxDisciplineCount) * plotH;
                  const hSayyiah = (d.sayyiahCount / maxDisciplineCount) * plotH;
                  const isActive = selectedTrendPoint?.date === d.date;
                  const labelStep = days <= 14 ? 2 : days <= 30 ? 4 : days <= 60 ? 8 : 12;
                  return (
                    <g
                      key={d.date}
                      onMouseEnter={() => setActiveTrendIdx(idx)}
                      onClick={() => setActiveTrendIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={padLeft + idx * slotW}
                        y={padTop}
                        width={slotW}
                        height={plotH}
                        fill={isActive ? "rgba(27,77,62,0.08)" : "transparent"}
                      />
                      <rect
                        x={xCenter - barW - 0.5}
                        y={padTop + plotH - hHasanah}
                        width={barW}
                        height={Math.max(0, hHasanah)}
                        rx="2"
                        fill="#059669"
                      />
                      <rect
                        x={xCenter + 0.5}
                        y={padTop + plotH - hSayyiah}
                        width={barW}
                        height={Math.max(0, hSayyiah)}
                        rx="2"
                        fill="#E11D48"
                      />
                      {(idx % labelStep === 0 || idx === dailyTrends.length - 1) && (
                        <text
                          x={xCenter}
                          y={svgHeight - 8}
                          textAnchor="middle"
                          fontSize="9"
                          fill="currentColor"
                          opacity={isActive ? "1" : "0.6"}
                          fontWeight={isActive ? "700" : "500"}
                        >
                          {d.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            )}
          </svg>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t border-[#E2EBF4] dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold">
            {chartTab === "ATTENDANCE" ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-1 rounded-full bg-[#1B4D3E]" />
                  Sholat 7 Waktu
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-1 rounded-full bg-[#C5A059]" />
                  KBM KMI
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                  <span className="w-3 border-t border-dashed border-amber-600" />
                  Batas Ujian 75%
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                  Hasanah (+)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-600" />
                  Sayyi&apos;ah (-)
                </span>
              </>
            )}
          </div>

          {selectedTrendPoint && (
            <div className="flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#FAF7EE] dark:bg-slate-800/80 border border-[#C5A059]/30 dark:border-slate-700 text-[11px] font-mono">
              <strong className="text-[#172033] dark:text-slate-100">{selectedTrendPoint.date}</strong>
              <span className="text-[#065F46] dark:text-emerald-400">
                Sholat: {selectedTrendPoint.sholatTotal > 0 ? `${selectedTrendPoint.sholatPct}% (${selectedTrendPoint.sholatHadir}/${selectedTrendPoint.sholatTotal})` : "-"}
              </span>
              <span className="text-[#A8833E] dark:text-amber-300">
                KMI: {selectedTrendPoint.kmiTotal > 0 ? `${selectedTrendPoint.kmiPct}%` : "-"}
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">+{selectedTrendPoint.hasanahCount} H</span>
              <span className="text-rose-600 dark:text-rose-400">-{selectedTrendPoint.sayyiahCount} S</span>
              <span className="font-bold text-[#172033] dark:text-slate-200">
                Net: {formatScoreWithSign(selectedTrendPoint.netScoreDelta)}
              </span>
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2EBF4] dark:border-slate-800">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100 uppercase tracking-wider">
                Kepatuhan 7 Waktu Sholat
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Deteksi waktu sholat paling rawan alpa selama {days} hari
              </p>
            </div>
            {weakestPrayer && (
              <span className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                Rawan: {weakestPrayer.waktuSholat} ({weakestPrayer.pct}%)
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {prayerBreakdown.map((pr) => {
              const barColor =
                pr.total === 0
                  ? "bg-slate-300 dark:bg-slate-700"
                  : pr.pct >= 85
                  ? "bg-emerald-600"
                  : pr.pct >= 70
                  ? "bg-amber-500"
                  : "bg-rose-600";
              return (
                <div key={pr.waktuSholat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#172033] dark:text-slate-100">{pr.waktuSholat}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400">{pr.hadir}H</span>
                      <span className="text-rose-600 dark:text-rose-400">{pr.alpa}A</span>
                      <span className="text-[#64748B] dark:text-slate-400">{pr.izinSakit}I/S</span>
                      <strong className="w-11 text-right text-[#172033] dark:text-slate-100">
                        {pr.total > 0 ? `${pr.pct}%` : "-"}
                      </strong>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#EEF2F6] dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pr.total > 0 ? Math.max(3, pr.pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2EBF4] dark:border-slate-800">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-rose-600" />
                Top Pemicu Pelanggaran (Sayyi&apos;ah)
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Kategori/unsur pelanggaran paling dominan dalam {days} hari terakhir
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">
              {summary.periodSayyiahCount} kasus
            </span>
          </div>

          {topViolationCategories.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#065F46] dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-900/50">
              Alhamdulillah, tidak ada catatan sayyi&apos;ah pada periode ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topViolationCategories.map((vc, idx) => (
                <div key={vc.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#172033] dark:text-slate-100 truncate">
                      {idx + 1}. {vc.category}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                      <span className="font-bold text-rose-600 dark:text-rose-400">{vc.count}x</span>
                      <span className="text-[#64748B] dark:text-slate-400">({formatScoreWithSign(vc.totalImpact)})</span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-rose-50 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-700"
                      style={{ width: `${Math.max(8, (vc.count / maxViolationCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E2EBF4] dark:border-slate-800">
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-[#172033] dark:text-slate-100 uppercase tracking-wider">
              Matriks Perbandingan Kesehatan Per Kelas
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Klik judul kolom untuk mengurutkan kelas berdasarkan risiko, skor akhlak, atau kehadiran
            </p>
          </div>
          <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-400">
            {sortedClassAnalytics.length} Kelas Terpantau
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="class-analytics-caption"
          className="overflow-x-auto rounded-2xl border border-[#E2EBF4] dark:border-slate-800"
        >
          <table className="w-full text-left border-collapse min-w-[720px]">
            <caption id="class-analytics-caption" className="sr-only">
              Perbandingan Skor Akhlak, Kehadiran Sholat, KMI, dan EWS Per Kelas
            </caption>
            <thead className="bg-[#FAF7EE] dark:bg-slate-800/90 sticky top-0 z-10">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-300 border-b border-[#E2EBF4] dark:border-slate-700">
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleClassSort("className")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B4D3E]">
                    Kelas <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">Santri</th>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleClassSort("avgAkhlakScore")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B4D3E]">
                    Rata Akhlak <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleClassSort("sholatPct")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B4D3E]">
                    Sholat % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleClassSort("kmiPct")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B4D3E]">
                    KBM KMI % <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">Hasanah / Sayyi&apos;ah</th>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleClassSort("criticalCount")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B4D3E]">
                    EWS Prioritas <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => toggleClassSort("examRiskCount")} className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B4D3E]">
                    Risiko Ujian <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EBF4] dark:divide-slate-800 text-xs">
              {sortedClassAnalytics.map((c: ClassAnalyticsRow) => (
                <tr key={c.className} className="hover:bg-[#FAF7EE]/50 dark:hover:bg-slate-800/40 transition-colors">
                  <th className="py-2.5 px-3 font-bold text-[#172033] dark:text-slate-100 whitespace-nowrap">
                    {c.className}
                    <span className="ml-1.5 text-[10px] font-semibold text-[#64748B] dark:text-slate-400">
                      ({c.gender === "Putri" ? "P" : "L"})
                    </span>
                  </th>
                  <td className="py-2.5 px-3 font-mono">{c.santriCount}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-[#065F46] dark:text-emerald-400">
                    {formatScore(c.avgAkhlakScore)}
                  </td>
                  <td className="py-2.5 px-3 font-mono">
                    <span className={c.sholatPct < 75 && c.sholatPct > 0 ? "text-rose-600 font-bold" : ""}>
                      {c.sholatPct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono">
                    <span className={c.kmiPct < 75 && c.kmiPct > 0 ? "text-rose-600 font-bold" : ""}>
                      {c.kmiPct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">+{c.hasanahCount}</span>
                    {" / "}
                    <span className="text-rose-600 dark:text-rose-400 font-bold">-{c.sayyiahCount}</span>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    {c.criticalCount + c.highRiskCount > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                        {c.criticalCount} Kritis • {c.highRiskCount} Tinggi
                      </span>
                    ) : (
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">Aman</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono">
                    {c.examRiskCount > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        {c.examRiskCount} santri
                      </span>
                    ) : (
                      <span className="text-[#64748B]">0</span>
                    )}
                  </td>
                </tr>
              ))}
              {sortedClassAnalytics.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-[#64748B]">
                    Belum ada data kelas pada filter yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#E2EBF4] dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-[#172033] dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              Watchlist Early Warning System (EWS) Santri
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Peringkat otomatis berdasarkan skor risiko komposit (0–100) dari kedekatan ambang SP, lonjakan sayyi&apos;ah, alpa sholat, dan syarat ujian KMI
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama santri, NIS, kelas, pemicu..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#1B4D3E]"
            />
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div role="tablist" aria-label="Filter Level Risiko EWS" className="flex items-center gap-1 overflow-x-auto pb-1">
            {(
              [
                { key: "AT_RISK", label: `Berisiko (${totalAtRisk})` },
                { key: "KRITIS", label: `Kritis (${summary.ewsCriticalCount})` },
                { key: "TINGGI", label: `Tinggi (${summary.ewsHighCount})` },
                { key: "WASPADA", label: `Waspada (${summary.ewsWatchCount})` },
                { key: "ALL", label: `Semua (${summary.totalSantri})` }
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={riskTab === tab.key}
                onClick={() => {
                  setRiskTab(tab.key);
                  setPage(1);
                }}
                className={`shrink-0 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  riskTab === tab.key
                    ? "border-[#1B4D3E] dark:border-emerald-400 text-[#1B4D3E] dark:text-emerald-400"
                    : "border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#172033]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "ALL", label: "Semua Domain" },
                { key: "AKHLAK", label: "Akhlak / SP" },
                { key: "SHOLAT", label: "Sholat" },
                { key: "KMI", label: "Akademik KMI" },
                { key: "OTHER", label: "Kesehatan & Izin" }
              ] as const
            ).map((df) => (
              <button
                key={df.key}
                type="button"
                onClick={() => {
                  setDomainFilter(df.key);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                  domainFilter === df.key
                    ? "bg-[#1B4D3E] text-white border-[#1B4D3E]"
                    : "bg-white dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border-[#E2EBF4] dark:border-slate-700"
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>
        </div>

        {pagedEws.length === 0 ? (
          <div className="py-12 text-center rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/40 border border-dashed border-[#CBD5E1] dark:border-slate-700 space-y-1.5">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-[#172033] dark:text-slate-100">
              Tidak ada santri pada kategori risiko ini
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Alhamdulillah kondisi santri pada filter aktif berada dalam zona aman.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pagedEws.map((item) => (
              <div
                key={item.santriId}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all space-y-3 ${
                  item.riskLevel === "KRITIS"
                    ? "border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20"
                    : item.riskLevel === "TINGGI"
                    ? "border-orange-200 dark:border-orange-900/70 bg-orange-50/35 dark:bg-orange-950/20"
                    : item.riskLevel === "WASPADA"
                    ? "border-amber-200 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/15"
                    : "border-[#E2EBF4] dark:border-slate-800 bg-white dark:bg-slate-900/60"
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={item.avatarUrl}
                      name={item.name}
                      gender={item.gender as "Putra" | "Putri"}
                      initials={item.avatar}
                      size="md"
                      variant={item.gender === "Putri" ? "gold" : "primary"}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-[#172033] dark:text-slate-100 truncate">
                          {item.name}
                        </h3>
                        {renderRiskBadge(item.riskLevel, item.riskScore)}
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 font-mono">
                        NIS {item.nis} • Kelas {item.class} ({item.gender})
                        {item.asrama ? ` • ${item.asrama}` : ""}
                        {item.musyrifName ? ` • Musyrif: ${item.musyrifName}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={getSantriProfileHref(item)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 text-xs font-bold text-[#1B4D3E] dark:text-emerald-400 hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Profil & Rapor</span>
                    </Link>
                    <Link
                      href={getActionHref()}
                      className="px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#153e32] inline-flex items-center gap-1"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{getActionLabel()}</span>
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-[#E2EBF4] dark:border-slate-800">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase block">Skor Akhlak</span>
                    <span className="text-sm font-black font-mono text-[#172033] dark:text-slate-100">
                      {formatScore(item.currentScore)}
                    </span>
                    <span className="block text-[10px] text-[#64748B] dark:text-slate-400 truncate">
                      {item.status} • {formatScore(item.distanceToThreshold)} ke {item.nextThresholdLabel.split(" ")[0]}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-[#E2EBF4] dark:border-slate-800">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase block">Tren {days} Hari</span>
                    <span
                      className={`text-sm font-black font-mono ${
                        item.scoreDeltaPeriod < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {formatScoreWithSign(item.scoreDeltaPeriod)}
                    </span>
                    <span className="block text-[10px] text-[#64748B] dark:text-slate-400">
                      +{item.recentHasanahCount} Hasanah • -{item.recentSayyiahCount} Sayyi&apos;ah
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-[#E2EBF4] dark:border-slate-800">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase block">Sholat 7 Waktu</span>
                    <span
                      className={`text-sm font-black font-mono ${
                        item.sholatPct < 75 && item.recentSholatTotal > 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-[#172033] dark:text-slate-100"
                      }`}
                    >
                      {item.recentSholatTotal > 0 ? `${item.sholatPct.toFixed(1)}%` : "-"}
                    </span>
                    <span className="block text-[10px] text-[#64748B] dark:text-slate-400">
                      Alpa {item.recentAlpaSholat} dari {item.recentSholatTotal} sesi
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/85 dark:bg-slate-900/70 border border-[#E2EBF4] dark:border-slate-800">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase block">Akademik KMI</span>
                    <span
                      className={`text-sm font-black font-mono ${
                        item.examWarning ? "text-rose-600 dark:text-rose-400" : "text-[#172033] dark:text-slate-100"
                      }`}
                    >
                      {item.kmiWajibJp > 0 ? `${item.kmiAttendancePct.toFixed(1)}%` : "-"}
                    </span>
                    <span className="block text-[10px] text-[#64748B] dark:text-slate-400 truncate">
                      {item.criticalMapelCount > 0
                        ? `${item.criticalMapelCount} mapel kritis`
                        : `Skor ${formatScore(item.kmiScore)} • ${item.kmiAlpaJp}A JP`}
                    </span>
                  </div>
                </div>

                {item.triggers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.triggers.map((tr) => (
                      <span
                        key={`${item.santriId}-${tr.code}`}
                        title={tr.detail}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                          tr.severity === "KRITIS"
                            ? "bg-rose-100/80 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                            : tr.severity === "TINGGI"
                            ? "bg-orange-100/80 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800"
                            : "bg-amber-100/80 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                        }`}
                      >
                        {tr.label} — <span className="font-normal">{tr.detail}</span>
                      </span>
                    ))}
                  </div>
                )}

                {item.recommendations.length > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-[#FAF7EE] dark:bg-slate-800/80 border border-[#C5A059]/30 dark:border-slate-700 text-[11px] text-[#172033] dark:text-slate-200">
                    <span className="font-bold text-[#854D0E] dark:text-amber-300">Rekomendasi Tindak Lanjut: </span>
                    {item.recommendations.join(" ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-[#E2EBF4] dark:border-slate-800 text-xs">
            <span className="text-[#64748B] dark:text-slate-400">
              Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredEws.length)} dari {filteredEws.length} santri
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 font-mono font-bold">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E2EBF4] dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
