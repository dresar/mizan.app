"use client";

import React, { useRef, useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Video,
  X,
  ExternalLink,
  Loader2,
  Paperclip,
  Play
} from "lucide-react";

export interface IzinAttachmentItem {
  url: string;
  name: string;
  kind: "image" | "video" | "document";
  size?: number;
}

export function detectAttachmentKind(url: string, name?: string): "image" | "video" | "document" {
  const target = `${url} ${name || ""}`.toLowerCase();
  if (/\.(jpg|jpeg|png|webp|gif|bmp|heic)(\?|$)/.test(target)) {
    return "image";
  }
  if (/\.(mp4|webm|mov|m4v|3gp|avi)(\?|$)/.test(target)) {
    return "video";
  }
  return "document";
}

export function parseIzinAttachments(raw?: string): IzinAttachmentItem[] {
  if (!raw || !raw.trim()) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => item && typeof item.url === "string" && item.url.trim() !== "")
          .map((item) => ({
            url: item.url,
            name: item.name || "Lampiran",
            kind: item.kind || detectAttachmentKind(item.url, item.name),
            size: typeof item.size === "number" ? item.size : undefined
          }));
      }
    } catch {
      void 0;
    }
  }
  return [
    {
      url: trimmed,
      name: trimmed.split("/").pop() || "Lampiran Bukti",
      kind: detectAttachmentKind(trimmed)
    }
  ];
}

export function serializeIzinAttachments(items: IzinAttachmentItem[]): string {
  if (items.length === 0) return "";
  return JSON.stringify(items);
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface IzinAttachmentUploaderProps {
  value: string;
  onChange: (serialized: string) => void;
}

export function IzinAttachmentUploader({ value, onChange }: IzinAttachmentUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const items = parseIzinAttachments(value);

  const triggerPick = (accept: string) => {
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = accept;
    fileInputRef.current.click();
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploadError("");
    setIsUploading(true);

    const nextItems = [...items];
    let token = "";
    try {
      token = localStorage.getItem("mizan_token") || "";
    } catch {
      void 0;
    }

    for (const file of files) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const headers: Record<string, string> = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        const res = await fetch("/api/upload-proof", {
          method: "POST",
          headers,
          credentials: "include",
          body: fd
        });
        const data = await res.json();
        if (data.success && data.data?.proofUrl) {
          const kind = file.type.startsWith("image/")
            ? "image"
            : file.type.startsWith("video/")
            ? "video"
            : detectAttachmentKind(data.data.proofUrl, file.name);
          nextItems.push({
            url: data.data.proofUrl,
            name: data.data.proofFileName || file.name,
            kind,
            size: data.data.proofFileSize || file.size
          });
        } else {
          setUploadError(data.message || `Gagal mengunggah ${file.name}`);
        }
      } catch {
        setUploadError(`Kendala koneksi saat mengunggah ${file.name}`);
      }
    }

    onChange(serializeIzinAttachments(nextItems));
    setIsUploading(false);
  };

  const removeItem = (idx: number) => {
    const next = items.filter((_, i) => i !== idx);
    onChange(serializeIzinAttachments(next));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold text-[#172033] flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5 text-[#A8833E]" />
          <span>Lampiran Bukti (Opsional: Surat Dokter, Foto, atau Video)</span>
        </label>
        {isUploading && (
          <span className="text-[10px] font-bold text-[#1B4D3E] flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            Mengunggah...
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFilesSelected}
      />

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={isUploading}
          onClick={() => triggerPick(".pdf,.doc,.docx,.txt,image/*")}
          className="p-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#1B4D3E] hover:bg-[#FAF7EE] text-[#172033] text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50"
        >
          <FileText className="w-4 h-4 text-[#A8833E]" />
          <span>Surat / PDF</span>
        </button>

        <button
          type="button"
          disabled={isUploading}
          onClick={() => triggerPick("image/*")}
          className="p-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#1B4D3E] hover:bg-[#ECFDF5] text-[#172033] text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50"
        >
          <ImageIcon className="w-4 h-4 text-emerald-700" />
          <span>Foto</span>
        </button>

        <button
          type="button"
          disabled={isUploading}
          onClick={() => triggerPick("video/*")}
          className="p-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#1B4D3E] hover:bg-blue-50 text-[#172033] text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50"
        >
          <Video className="w-4 h-4 text-blue-600" />
          <span>Video</span>
        </button>
      </div>

      {uploadError && (
        <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
          {uploadError}
        </p>
      )}

      {items.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {items.map((item, idx) => (
            <div
              key={`${item.url}-${idx}`}
              className="p-2 rounded-xl bg-white border border-[#E2EBF4] flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.kind === "image" ? (
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-9 h-9 rounded-lg object-cover border border-[#E2EBF4] shrink-0"
                  />
                ) : item.kind === "video" ? (
                  <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-[#FAF7EE] text-[#A8833E] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#172033] truncate">{item.name}</p>
                  <p className="text-[10px] text-[#64748B]">
                    {item.kind === "image" ? "Foto" : item.kind === "video" ? "Video" : "Dokumen / Surat"}
                    {item.size ? ` • ${formatBytes(item.size)}` : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="w-7 h-7 rounded-lg text-[#94A3B8] hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center shrink-0 cursor-pointer"
                title="Hapus Lampiran"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function IzinAttachmentPreview({ value }: { value?: string }) {
  const [activeMedia, setActiveMedia] = useState<IzinAttachmentItem | null>(null);
  const items = parseIzinAttachments(value);

  if (items.length === 0) return null;

  return (
    <>
      <div className="pt-1.5 border-t border-[#D4C9B5]/40 space-y-1.5">
        <span className="text-[10px] font-bold text-[#64748B] flex items-center gap-1">
          <Paperclip className="w-3 h-3 text-[#A8833E]" />
          <span>Lampiran Bukti ({items.length})</span>
        </span>

        <div className="flex flex-wrap gap-1.5">
          {items.map((item, idx) => {
            if (item.kind === "image") {
              return (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveMedia(item)}
                  className="group relative w-14 h-14 rounded-xl overflow-hidden border border-[#CBD5E1] bg-white hover:border-[#1B4D3E] transition-all cursor-pointer"
                  title={`Lihat foto: ${item.name}`}
                >
                  <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                </button>
              );
            }

            if (item.kind === "video") {
              return (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveMedia(item)}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span className="truncate max-w-[110px]">{item.name}</span>
                </button>
              );
            }

            return (
              <a
                key={`${item.url}-${idx}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FAF7EE] border border-[#C5A059]/40 text-[#854D0E] text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
              >
                <FileText className="w-3 h-3 text-[#C5A059]" />
                <span className="truncate max-w-[120px]">{item.name}</span>
                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              </a>
            );
          })}
        </div>
      </div>

      {activeMedia && (
        <div
          onClick={() => setActiveMedia(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-white p-3.5 space-y-2.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2EBF4]">
              <span className="text-xs font-bold text-[#172033] truncate">{activeMedia.name}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={activeMedia.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7EE] text-[#854D0E] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Buka</span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveMedia(null)}
                  className="w-7 h-7 rounded-lg bg-[#F1F5F9] text-[#64748B] hover:text-[#172033] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeMedia.kind === "video" ? (
              <video
                src={activeMedia.url}
                controls
                autoPlay
                className="w-full max-h-[70vh] rounded-2xl bg-black"
              />
            ) : (
              <img
                src={activeMedia.url}
                alt={activeMedia.name}
                className="w-full max-h-[70vh] object-contain rounded-2xl bg-[#F8FAFC]"
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
