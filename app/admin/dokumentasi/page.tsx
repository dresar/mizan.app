"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  BookMarked,
  Search,
  HelpCircle,
  GitBranch,
  Layers,
  ShieldCheck,
  Calculator,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  X,
  Sparkles,
  CheckCircle2,
  MessageSquarePlus,
  Users,
  Lock,
  Radio,
  Server
} from "lucide-react";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { useMizan } from "@/lib/mizan-context";
import { formatScore } from "@/lib/mock-data";
import {
  DocRoleFilter,
  QUICK_QUESTIONS,
  DOC_WORKFLOWS,
  DOC_MODULES,
  DOC_SCORE_RULES,
  DOC_ROLE_MATRIX,
  DOC_FAQS
} from "@/lib/system-docs-data";

type DocTab = "semua" | "alur" | "faq" | "menu" | "aturan";

function normalizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function scoreMatch(tokens: string[], haystack: string): number {
  if (tokens.length === 0) return 0;
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (lower.includes(token)) {
      score += 1;
    }
  }
  return score;
}

export default function AdminDokumentasiPage() {
  const { settings, santriList, userList, openFeedbackModal } = useMizan();
  const [activeTab, setActiveTab] = useState<DocTab>("semua");
  const [query, setQuery] = useState("");
  const [faqCategory, setFaqCategory] = useState<string>("Semua");
  const [roleFilter, setRoleFilter] = useState<DocRoleFilter>("SEMUA");
  const [expandedWorkflows, setExpandedWorkflows] = useState<Record<string, boolean>>({
    "wf-penilaian": true,
    "wf-perizinan": true
  });
  const [expandedFaqs, setExpandedFaqs] = useState<Record<string, boolean>>({
    "faq-lock-massal": true
  });

  const tokens = useMemo(() => normalizeQuery(query), [query]);
  const hasQuery = tokens.length > 0;

  const matchedFaqs = useMemo(() => {
    return DOC_FAQS.filter((item) => {
      const catOk = faqCategory === "Semua" || item.category === faqCategory;
      if (!catOk && !hasQuery) return false;
      if (!hasQuery) return true;
      const text = `${item.question} ${item.answer} ${(item.steps || []).join(" ")} ${item.keywords.join(" ")}`;
      return scoreMatch(tokens, text) > 0;
    }).sort((a, b) => {
      if (!hasQuery) return 0;
      const sa = scoreMatch(tokens, `${a.question} ${a.keywords.join(" ")} ${a.answer}`);
      const sb = scoreMatch(tokens, `${b.question} ${b.keywords.join(" ")} ${b.answer}`);
      return sb - sa;
    });
  }, [faqCategory, hasQuery, tokens]);

  const matchedWorkflows = useMemo(() => {
    return DOC_WORKFLOWS.filter((wf) => {
      if (!hasQuery) return true;
      const text = `${wf.title} ${wf.summary} ${wf.category} ${wf.keywords.join(" ")} ${wf.steps
        .map((s) => `${s.title} ${s.actor} ${s.detail}`)
        .join(" ")}`;
      return scoreMatch(tokens, text) > 0;
    });
  }, [hasQuery, tokens]);

  const matchedModules = useMemo(() => {
    return DOC_MODULES.filter((mod) => {
      const roleOk = roleFilter === "SEMUA" || mod.role === roleFilter;
      if (!roleOk && !hasQuery) return false;
      if (!hasQuery) return true;
      const text = `${mod.name} ${mod.route} ${mod.summary} ${mod.functions.join(" ")} ${mod.tips} ${mod.keywords.join(" ")}`;
      return scoreMatch(tokens, text) > 0;
    });
  }, [roleFilter, hasQuery, tokens]);

  const topDirectAnswer = useMemo(() => {
    if (!hasQuery) return null;
    if (matchedFaqs.length > 0) {
      return { type: "faq" as const, item: matchedFaqs[0] };
    }
    if (matchedWorkflows.length > 0) {
      return { type: "workflow" as const, item: matchedWorkflows[0] };
    }
    if (matchedModules.length > 0) {
      return { type: "module" as const, item: matchedModules[0] };
    }
    return null;
  }, [hasQuery, matchedFaqs, matchedWorkflows, matchedModules]);

  const faqCategories = [
    "Semua",
    "Perizinan & QR",
    "Penilaian & SP",
    "Rapor PDF",
    "Absensi Sholat",
    "Data & Pengaturan",
    "Umum & Akses"
  ];

  const toggleWorkflow = (id: string) => {
    setExpandedWorkflows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleFaq = (id: string) => {
    setExpandedFaqs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleQuickQuestion = (q: string) => {
    setQuery(q);
    setActiveTab("semua");
  };

  const showWorkflowsSection = activeTab === "semua" || activeTab === "alur";
  const showFaqsSection = activeTab === "semua" || activeTab === "faq";
  const showModulesSection = activeTab === "semua" || activeTab === "menu";
  const showRulesSection = activeTab === "semua" || activeTab === "aturan";

  return (
    <RoleShell>
      <div className="max-w-6xl mx-auto space-y-5 pb-20">
        <div className="rounded-[28px] p-5 sm:p-6 bg-gradient-to-br from-[#1B4D3E] via-[#173F33] to-[#112F26] text-white border border-[#C5A059]/40 shadow-xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-[#C5A059]/40 text-[10px] font-bold text-[#F4ECDA]">
                <BookMarked className="w-3.5 h-3.5 text-[#C5A059]" />
                <span>Pusat Dokumentasi & Panduan Sistem MIZAN</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-serif font-black tracking-tight text-white">
                Alur Kerja, Fungsi Menu, & Tanya Jawab Sistem
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 max-w-3xl">
                Panduan lengkap cara kerja penilaian Hasanah/Sayyi&apos;ah, absensi 7 waktu sholat, pembatasan &amp; kunci perizinan, scan QR Satpam, cetak Rapor Mental PDF, impor Excel, hingga konfigurasi sistem.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 shrink-0">
              <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15 text-center">
                <span className="block text-base sm:text-lg font-black font-mono text-[#F4ECDA]">
                  {DOC_WORKFLOWS.length}
                </span>
                <span className="block text-[10px] text-emerald-100/80">Alur Kerja</span>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15 text-center">
                <span className="block text-base sm:text-lg font-black font-mono text-[#F4ECDA]">
                  {DOC_MODULES.length}
                </span>
                <span className="block text-[10px] text-emerald-100/80">Panduan Menu</span>
              </div>
              <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15 text-center">
                <span className="block text-base sm:text-lg font-black font-mono text-[#F4ECDA]">
                  {DOC_FAQS.length}
                </span>
                <span className="block text-[10px] text-emerald-100/80">Tanya Jawab</span>
              </div>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#1B4D3E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tanya tentang fungsi sistem, contoh: 'cara kunci izin ujian', 'rumus skor sp 1', 'import excel', 'scan qr satpam'..."
              className="w-full pl-10 pr-10 py-3 rounded-2xl bg-white text-[#172033] text-xs sm:text-sm font-semibold placeholder:text-[#64748B] shadow-md focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#64748B] hover:text-[#172033] hover:bg-[#F1F5F9]"
                aria-label="Bersihkan pencarian"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/80 block">
              Pertanyaan Cepat (Klik untuk langsung melihat jawaban):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleQuickQuestion(q)}
                  className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-[11px] font-semibold text-white transition-colors text-left cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {hasQuery && (
          <Card className="p-4 sm:p-5 bg-[#FAF7EE] dark:bg-slate-900/90 border-[#C5A059]/40 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#A8833E]" />
                <h2 className="text-xs sm:text-sm font-bold text-[#172033] uppercase tracking-wider">
                  Jawaban Instan untuk &ldquo;{query}&rdquo;
                </h2>
              </div>
              <span className="text-[11px] font-bold text-[#065F46] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full">
                {matchedFaqs.length + matchedWorkflows.length + matchedModules.length} hasil cocok
              </span>
            </div>

            {topDirectAnswer ? (
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-[#E2EBF4] space-y-2.5">
                {topDirectAnswer.type === "faq" && (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#172033]">
                        {topDirectAnswer.item.question}
                      </h3>
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46]">
                        {topDirectAnswer.item.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      {topDirectAnswer.item.answer}
                    </p>
                    {topDirectAnswer.item.steps && (
                      <ol className="space-y-1 pl-4 list-decimal text-xs text-[#172033]">
                        {topDirectAnswer.item.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    )}
                    {topDirectAnswer.item.relatedRoute && (
                      <div className="pt-1">
                        <Link
                          href={topDirectAnswer.item.relatedRoute}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold hover:bg-[#143B30] transition-colors"
                        >
                          <span>{topDirectAnswer.item.relatedLabel || "Buka Halaman"}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    )}
                  </>
                )}

                {topDirectAnswer.type === "workflow" && (
                  <>
                    <h3 className="text-sm font-bold text-[#172033]">{topDirectAnswer.item.title}</h3>
                    <p className="text-xs text-[#475569]">{topDirectAnswer.item.summary}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {topDirectAnswer.item.steps.map((s) => (
                        <div key={s.title} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-1">
                          <span className="text-xs font-bold text-[#1B4D3E] block">{s.title}</span>
                          <span className="text-[11px] text-[#475569] block">{s.detail}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {topDirectAnswer.type === "module" && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#172033]">{topDirectAnswer.item.name}</h3>
                      <Link
                        href={topDirectAnswer.item.route}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#1B4D3E] text-white text-[11px] font-bold"
                      >
                        <span>Buka {topDirectAnswer.item.route}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                    <p className="text-xs text-[#475569]">{topDirectAnswer.item.summary}</p>
                  </>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-white border border-[#E2EBF4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#64748B]">
                  Tidak ditemukan topik yang persis cocok dengan kata kunci tersebut. Coba kata kunci lebih singkat (misal: &ldquo;izin&rdquo;, &ldquo;rapor&rdquo;, &ldquo;skor&rdquo;, &ldquo;excel&rdquo;) atau kirim pertanyaan lewat menu Masukan.
                </p>
                <button
                  type="button"
                  onClick={() => openFeedbackModal("SARAN")}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>Tanyakan ke Pengelola</span>
                </button>
              </div>
            )}
          </Card>
        )}

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2EBF4] dark:border-slate-800 shadow-2xs">
          {[
            { id: "semua" as const, label: "Semua Lengkap", icon: Layers },
            { id: "alur" as const, label: "Alur Kerja Sistem", icon: GitBranch },
            { id: "faq" as const, label: "Tanya & FAQ", icon: HelpCircle },
            { id: "menu" as const, label: "Panduan Menu & Fungsi", icon: BookMarked },
            { id: "aturan" as const, label: "Rumus Skor, Hak Akses & Teknis", icon: Calculator }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#1B4D3E] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#172033] hover:bg-[#FAF7EE]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="mizan-card-sub p-3.5 space-y-1">
            <span className="text-[10px] font-bold text-[#64748B] uppercase block">Skor Awal / Maksimal</span>
            <span className="text-sm font-black font-mono text-[#1B4D3E] block">
              {formatScore(settings?.defaultBaseScore ?? 70)} / {formatScore(settings?.maxScore ?? 100)}
            </span>
            <span className="text-[10px] text-[#64748B] block">Semester: {settings?.activeSemester || "Ganjil 2026/2027"}</span>
          </div>
          <div className="mizan-card-sub p-3.5 space-y-1">
            <span className="text-[10px] font-bold text-[#64748B] uppercase block">Batas Input &amp; Sanggah</span>
            <span className="text-sm font-black font-mono text-[#172033] block">
              {settings?.inputTimeLimitHours ?? 48} Jam / {settings?.sanggahanTimeLimitHours ?? 24} Jam
            </span>
            <span className="text-[10px] text-[#64748B] block">Input Pembina / Masa Sanggah</span>
          </div>
          <div className="mizan-card-sub p-3.5 space-y-1">
            <span className="text-[10px] font-bold text-[#64748B] uppercase block">Status Kunci Izin Global</span>
            <span className={`text-sm font-black block ${settings?.izinGlobalLockActive ? "text-rose-600" : "text-[#065F46]"}`}>
              {settings?.izinGlobalLockActive ? `Terkunci (${settings?.izinGlobalLockScope || "Semua"})` : "Terbuka Normal"}
            </span>
            <span className="text-[10px] text-[#64748B] block">Kuota Sering Izin: {settings?.izinFrequentLimit ?? 3}x</span>
          </div>
          <div className="mizan-card-sub p-3.5 space-y-1">
            <span className="text-[10px] font-bold text-[#64748B] uppercase block">Populasi Data Aktif</span>
            <span className="text-sm font-black font-mono text-[#172033] block">
              {santriList.length} Santri • {userList.length} Akun
            </span>
            <span className="text-[10px] text-[#64748B] block">Tersinkron ke PostgreSQL</span>
          </div>
        </div>

        {showWorkflowsSection && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-sm sm:text-base font-serif font-black text-[#172033]">
                  Alur Kerja Sistem End-to-End ({matchedWorkflows.length})
                </h2>
              </div>
            </div>

            <div className="space-y-3">
              {matchedWorkflows.map((wf) => {
                const isOpen = !!expandedWorkflows[wf.id];
                return (
                  <Card key={wf.id} className="p-4 sm:p-5 bg-white space-y-3">
                    <button
                      type="button"
                      onClick={() => toggleWorkflow(wf.id)}
                      className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                            {wf.category}
                          </span>
                          <span className="text-[10px] font-semibold text-[#64748B]">
                            Aktor: {wf.roles.join(", ")}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-[#172033]">
                          {wf.title}
                        </h3>
                        <p className="text-xs text-[#64748B] leading-relaxed">
                          {wf.summary}
                        </p>
                      </div>
                      <div className="shrink-0 p-1.5 rounded-xl bg-[#FAF7EE] text-[#1B4D3E]">
                        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="pt-2 border-t border-[#E2EBF4] grid grid-cols-1 md:grid-cols-2 gap-3">
                        {wf.steps.map((step) => (
                          <div
                            key={step.title}
                            className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2EBF4] space-y-2 flex flex-col justify-between"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#1B4D3E]">{step.title}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF7EE] text-[#A8833E] border border-[#C5A059]/30 shrink-0">
                                  {step.actor}
                                </span>
                              </div>
                              <p className="text-xs text-[#475569] leading-relaxed">{step.detail}</p>
                            </div>
                            {step.route && (
                              <div>
                                <Link
                                  href={step.route}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B4D3E] hover:underline"
                                >
                                  <span>{step.routeLabel || "Buka Menu"}</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {showFaqsSection && (
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-sm sm:text-base font-serif font-black text-[#172033]">
                  Pusat Pertanyaan &amp; Jawaban Lengkap ({matchedFaqs.length})
                </h2>
              </div>

              <div className="flex flex-wrap gap-1">
                {faqCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFaqCategory(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                      faqCategory === cat
                        ? "bg-[#1B4D3E] text-white"
                        : "bg-white border border-[#E2EBF4] text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {matchedFaqs.map((faq) => {
                const isOpen = !!expandedFaqs[faq.id] || hasQuery;
                return (
                  <Card key={faq.id} className="p-4 bg-white">
                    <button
                      type="button"
                      onClick={() => toggleFaq(faq.id)}
                      className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF7EE] text-[#A8833E] border border-[#C5A059]/30">
                          {faq.category}
                        </span>
                        <h3 className="text-xs sm:text-sm font-bold text-[#172033]">
                          {faq.question}
                        </h3>
                      </div>
                      <div className="shrink-0 p-1 rounded-lg bg-[#F8FAFC] text-[#64748B]">
                        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="mt-3 pt-3 border-t border-[#F1F5F9] space-y-2.5">
                        <p className="text-xs text-[#475569] leading-relaxed">{faq.answer}</p>
                        {faq.steps && faq.steps.length > 0 && (
                          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-1.5">
                            <span className="text-[11px] font-bold text-[#1B4D3E] block">
                              Langkah-langkah:
                            </span>
                            <ol className="space-y-1 pl-4 list-decimal text-xs text-[#172033]">
                              {faq.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                          </div>
                        )}
                        {faq.relatedRoute && (
                          <Link
                            href={faq.relatedRoute}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5] text-xs font-bold transition-colors"
                          >
                            <span>{faq.relatedLabel || "Buka Menu Terkait"}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {showModulesSection && (
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-[#1B4D3E]" />
                <h2 className="text-sm sm:text-base font-serif font-black text-[#172033]">
                  Panduan Setiap Menu &amp; Fungsi Fitur ({matchedModules.length})
                </h2>
              </div>

              <div className="flex flex-wrap gap-1">
                {(["SEMUA", "SUPER_ADMIN", "PENGASUHAN", "SATPAM"] as DocRoleFilter[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                      roleFilter === r
                        ? "bg-[#1B4D3E] text-white"
                        : "bg-white border border-[#E2EBF4] text-[#64748B] hover:text-[#172033]"
                    }`}
                  >
                    {r === "SEMUA" ? "Semua Portal" : r === "SUPER_ADMIN" ? "Admin" : r === "PENGASUHAN" ? "BK & Guru" : "Satpam & Ortu"}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matchedModules.map((mod) => (
                <Card key={mod.id} className="p-4 sm:p-5 bg-white flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-[#A8833E] block">
                          {mod.route}
                        </span>
                        <h3 className="text-sm font-bold text-[#172033]">{mod.name}</h3>
                      </div>
                      <Link
                        href={mod.route}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FAF7EE] hover:bg-[#F4ECDA] text-[#1B4D3E] border border-[#C5A059]/30 text-[11px] font-bold transition-colors"
                      >
                        <span>Buka</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                    <p className="text-xs text-[#475569] leading-relaxed">{mod.summary}</p>
                    <ul className="space-y-1">
                      {mod.functions.map((fn, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 text-xs text-[#172033]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#065F46] shrink-0 mt-0.5" />
                          <span>{fn}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF7EE] border border-[#C5A059]/25 text-[11px] text-[#854D0E] font-medium">
                    Tips: {mod.tips}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        )}

        {showRulesSection && (
          <section className="space-y-4">
            <Card className="p-4 sm:p-5 bg-white space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E2EBF4]">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#1B4D3E]" />
                  <div>
                    <h2 className="text-sm font-bold text-[#172033]">
                      Kamus Rumus Poin &amp; Ambang Batas Status Pembinaan (SP)
                    </h2>
                    <p className="text-[11px] text-[#64748B]">
                      Seluruh nilai default dapat disesuaikan kapan saja lewat menu Pengaturan Nilai.
                    </p>
                  </div>
                </div>
                <Link
                  href="/admin/pengaturan-nilai"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold shrink-0"
                >
                  <span>Ubah Ambang Batas</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2EBF4] text-[#64748B] text-[11px] uppercase">
                      <th className="py-2 pr-3 font-bold">Status Pembinaan</th>
                      <th className="py-2 px-3 font-bold">Rentang Skor</th>
                      <th className="py-2 px-3 font-bold">Tindakan / Sanksi</th>
                      <th className="py-2 pl-3 font-bold">Penanggung Jawab</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {DOC_SCORE_RULES.map((rule) => (
                      <tr key={rule.level}>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${rule.badgeClass}`}>
                            {rule.level}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#172033] whitespace-nowrap">
                          {rule.range}
                        </td>
                        <td className="py-2.5 px-3 text-[#475569]">{rule.action}</td>
                        <td className="py-2.5 pl-3 font-semibold text-[#172033] whitespace-nowrap">{rule.pic}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-4 sm:p-5 bg-white space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2EBF4]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1B4D3E]" />
                  <div>
                    <h2 className="text-sm font-bold text-[#172033]">
                      Matriks Role Pengguna &amp; Isolasi Gender (RBAC)
                    </h2>
                    <p className="text-[11px] text-[#64748B]">
                      Pembagian kewenangan 5 role aktif dalam sistem Mizan Pesantren.
                    </p>
                  </div>
                </div>
                <Link
                  href="/admin/users"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF7EE] text-[#1B4D3E] border border-[#C5A059]/30 text-xs font-bold shrink-0"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Kelola Pengguna</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DOC_ROLE_MATRIX.map((r) => (
                  <div key={r.code} className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#172033]">{r.role}</h3>
                        <span className="text-[10px] font-mono text-[#A8833E] font-bold">
                          Role: {r.code} • Rute Awal: {r.homeRoute}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E2EBF4] text-[#475569]">
                        {r.loginSample}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1B4D3E]">
                      <Lock className="w-3 h-3 text-[#C5A059]" />
                      <span>Cakupan: {r.scope}</span>
                    </div>
                    <ul className="space-y-1">
                      {r.capabilities.map((cap, idx) => (
                        <li key={idx} className="text-xs text-[#475569] flex items-start gap-1.5">
                          <span className="text-[#1B4D3E] font-bold">•</span>
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-4 sm:p-5 bg-white space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-[#E2EBF4]">
                <Server className="w-4 h-4 text-[#1B4D3E]" />
                <div>
                  <h2 className="text-sm font-bold text-[#172033]">
                    Ringkasan Arsitektur Teknis, Endpoint API &amp; Real-Time Sync
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    Referensi cepat bagi administrator teknis untuk troubleshooting integrasi dan pemantauan server.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-[#172033]">
                    <Radio className="w-3.5 h-3.5 text-[#065F46]" />
                    <span>Backend &amp; Real-Time Hub</span>
                  </div>
                  <p className="text-[#475569]">
                    Server Go Fiber v2 + PostgreSQL (`pgx/v5`) melayani aset statis Next.js 16 dan WebSocket `/ws` + `/api/broadcast` secara langsung dalam satu binary mandiri.
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-1">
                  <span className="font-bold text-[#172033] block">Endpoint Operasional Utama</span>
                  <p className="text-[#475569] font-mono text-[11px] leading-relaxed">
                    /api/data • /api/santri • /api/absensi • /api/penilaian • /api/monitoring/perizinan • /api/monitoring/perizinan/verify • /api/settings • /api/upload-proof • /api/upload-avatar
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2EBF4] space-y-1">
                  <span className="font-bold text-[#172033] block">Keamanan &amp; Audit</span>
                  <p className="text-[#475569]">
                    Otorisasi berbasis cookie sesi &amp; peran (`RequireRoles`), pemisahan gender ketat di level API, dan pencatatan aktivitas real-time pada `/admin/logs` serta `/health`.
                  </p>
                </div>
              </div>
            </Card>
          </section>
        )}

        <Card className="p-4 sm:p-5 bg-[#FAF7EE] border-[#C5A059]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-xs sm:text-sm font-bold text-[#172033]">
              Masih ada pertanyaan atau menemukan kendala fungsi tertentu?
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Kirim pertanyaan, saran perbaikan, atau laporan bug langsung ke tim pengelola sistem Mizan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openFeedbackModal("SARAN")}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#1B4D3E] hover:bg-[#143B30] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
          >
            <MessageSquarePlus className="w-4 h-4 text-[#C5A059]" />
            <span>Ajukan Pertanyaan / Masukan</span>
          </button>
        </Card>
      </div>
    </RoleShell>
  );
}
