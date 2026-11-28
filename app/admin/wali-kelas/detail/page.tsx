"use client";

import React, { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Share2, Edit2, ExternalLink } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";
import { RoleShell } from "@/components/RoleShell";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { Pagination } from "@/components/ui/Pagination";
import { ShareModal } from "@/components/ShareModal";

function WaliKelasDetailContent() {
  const searchParams = useSearchParams();
  const teacherId = searchParams.get("id") || "";

  const { userList, classList, santriList, penilaianList } = useMizan();
  const [detailPage, setDetailPage] = useState(1);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const DETAIL_PAGE_SIZE = 20;

  const teacher = userList.find((u) => u.id === teacherId);

  const teacherMeta = useMemo(() => {
    if (!teacher) return null;
    const matchMain = classList.find((c) => c.guruId === teacher.id || c.waliKelas === teacher.name);
    const matchPendamping = classList.find((c) => c.pendampingId === teacher.id || c.pendampingWali === teacher.name);
    const matchAsisten = classList.find((c) => c.asistenWali && c.asistenWali.includes(teacher.name));
    let roleInClass = "Pembina Asrama";
    let assignedClass = teacher.assignedClass?.toUpperCase() || "";
    if (matchMain) {
      roleInClass = "Wali Kelas Utama";
      assignedClass = matchMain.name;
    } else if (matchPendamping) {
      roleInClass = "Wali Kelas Pendamping";
      assignedClass = matchPendamping.name;
    } else if (matchAsisten) {
      roleInClass = "Asisten Wali Kelas";
      assignedClass = matchAsisten.name;
    }
    const assignedStudents = assignedClass
      ? santriList.filter((s) => s.class.toUpperCase() === assignedClass.toUpperCase())
      : [];
    const reportsCount = penilaianList.filter((p) => p.guruId === teacher.id || p.guruName === teacher.name).length;
    const avgScore =
      assignedStudents.length > 0
        ? (assignedStudents.reduce((acc, s) => acc + s.currentScore, 0) / assignedStudents.length).toFixed(3).replace(".", ",")
        : "70,000";
    const attentionCount = assignedStudents.filter((s) => s.currentScore < 60).length;
    return {
      roleInClass,
      assignedClass,
      assignedStudents,
      reportsCount,
      avgScore,
      attentionCount
    };
  }, [teacher, classList, santriList, penilaianList]);

  if (userList.length > 0 && !teacher) {
    return (
      <RoleShell>
        <div className="max-w-xl mx-auto py-12 text-center space-y-3">
          <p className="text-sm font-bold text-[#64748B]">Data wali kelas / pembina tidak ditemukan.</p>
          <Link
            href="/admin/wali-kelas"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4D3E] text-white text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>
      </RoleShell>
    );
  }

  if (!teacher || !teacherMeta) return null;

  const totalPages = Math.max(1, Math.ceil(teacherMeta.assignedStudents.length / DETAIL_PAGE_SIZE));
  const paginatedStudents = teacherMeta.assignedStudents.slice(
    (detailPage - 1) * DETAIL_PAGE_SIZE,
    detailPage * DETAIL_PAGE_SIZE
  );

  return (
    <RoleShell>
      <div className="w-full space-y-4 pb-28">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Link
            href="/admin/wali-kelas"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full mizan-btn-ghost text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href={`/admin/users/edit?id=${teacher.id}&back=${encodeURIComponent(`/admin/wali-kelas/detail?id=${teacher.id}`)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF7EE] text-[#A8833E] border border-[#C5A059]/40 hover:bg-[#F3EBD8] text-xs font-bold"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Ubah</span>
            </Link>

            <Link
              href={`/admin/wali-kelas/tugaskan?teacherId=${teacher.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#172033] border border-[#E2E8F0] hover:bg-[#FAF7EE] text-xs font-bold"
            >
              <span>Tugaskan</span>
            </Link>

            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1B4D3E] text-white text-xs font-bold cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Bagikan</span>
            </button>
          </div>
        </div>

        <Card className="p-5 bg-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Avatar
              initials={teacher.avatarInitials}
              src={teacher.avatarUrl}
              name={teacher.name}
              gender={teacher.gender}
              size="xl"
              variant={teacher.gender === "Putri" ? "gold" : "primary"}
            />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-serif font-black text-[#172033]">
                {teacher.name}
              </h1>
              <p className="text-xs text-[#64748B] mt-0.5">
                {teacherMeta.roleInClass} • Kelas {teacherMeta.assignedClass || "-"} • {teacher.gender || "Putra"}
              </p>
              <p className="text-xs font-mono text-[#94A3B8] mt-0.5">@{teacher.username}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center">
              <span className="text-[10px] text-[#64748B] font-bold uppercase block">Total Santri</span>
              <span className="text-lg font-black font-mono text-[#172033] mt-0.5 block">
                {teacherMeta.assignedStudents.length}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center">
              <span className="text-[10px] text-[#64748B] font-bold uppercase block">Rata-rata Skor</span>
              <span className="text-lg font-black font-mono text-[#1B4D3E] mt-0.5 block">
                {teacherMeta.avgScore}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center">
              <span className="text-[10px] text-[#64748B] font-bold uppercase block">Perlu Binaan</span>
              <span className="text-lg font-black font-mono text-red-600 mt-0.5 block">
                {teacherMeta.attentionCount}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center">
              <span className="text-[10px] text-[#64748B] font-bold uppercase block">Total Laporan</span>
              <span className="text-lg font-black font-mono text-[#1B4D3E] mt-0.5 block">
                {teacherMeta.reportsCount}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5 bg-white space-y-3">
          <h2 className="text-xs sm:text-sm font-bold text-[#172033]">
            Daftar Santri Binaan Kelas {teacherMeta.assignedClass || "-"} ({teacherMeta.assignedStudents.length})
          </h2>

          {teacherMeta.assignedStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#94A3B8] bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0]">
              Tidak ada santri yang terdaftar di kelas binaan ini.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-2xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] font-semibold">
                      <th className="py-2.5 px-3">No</th>
                      <th className="py-2.5 px-3">NIS</th>
                      <th className="py-2.5 px-3">Nama Santri</th>
                      <th className="py-2.5 px-3">Asrama & Kamar</th>
                      <th className="py-2.5 px-3 text-center">Skor</th>
                      <th className="py-2.5 px-3 text-right">Profil</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {paginatedStudents.map((s, idx) => (
                      <tr key={s.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3 font-mono text-[#94A3B8]">
                          {(detailPage - 1) * DETAIL_PAGE_SIZE + idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#64748B]">{s.nis}</td>
                        <td className="py-2.5 px-3 font-bold text-[#172033]">{s.name}</td>
                        <td className="py-2.5 px-3 text-[#64748B]">
                          {s.asrama || "-"} - {s.kamar || "-"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold font-mono text-[#1B4D3E]">
                          {s.currentScore.toFixed(3).replace(".", ",")}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Link
                            href={`/guru/santri/${s.id}`}
                            className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#1B4D3E] text-white inline-flex items-center gap-1"
                          >
                            <span>Profil</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                currentPage={detailPage}
                totalPages={totalPages}
                onPageChange={setDetailPage}
                totalItems={teacherMeta.assignedStudents.length}
                itemsPerPage={DETAIL_PAGE_SIZE}
                itemName="santri"
              />
            </>
          )}
        </Card>
      </div>

      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        initialType="USTADZ"
        targetUstadz={teacher}
      />
    </RoleShell>
  );
}

export default function AdminWaliKelasDetailPage() {
  return (
    <Suspense fallback={null}>
      <WaliKelasDetailContent />
    </Suspense>
  );
}
