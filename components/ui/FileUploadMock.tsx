"use client";

import React, { useId, useRef, useState } from "react";
import { UploadCloud, FileCheck, X, Loader2 } from "lucide-react";
import { useMizan } from "@/lib/mizan-context";

interface FileUploadMockProps {
  onFileChange?: (fileInfo: { name: string; size: number; url?: string } | null) => void;
  initialFile?: { name: string; size: number; url?: string } | null;
  className?: string;
}

function detectMedia(name: string, url?: string) {
  const src = `${name} ${url || ""}`.toLowerCase();
  return {
    isImage: /\.(png|jpe?g|gif|webp|bmp|svg)([?#]|$)/.test(src),
    isVideo: /\.(mp4|webm|mov|m4v)([?#]|$)/.test(src)
  };
}

export function FileUploadMock({ onFileChange, initialFile, className = "" }: FileUploadMockProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [overrideFile, setOverrideFile] = useState<{
    name: string;
    size: number;
    isImage: boolean;
    isVideo: boolean;
    url?: string;
  } | null | undefined>(undefined);
  const [isUploading, setIsUploading] = useState(false);
  const { showToast } = useMizan();

  const initialInfo = initialFile
    ? { ...initialFile, ...detectMedia(initialFile.name, initialFile.url) }
    : null;
  const selectedFile = overrideFile !== undefined ? overrideFile : initialInfo;

  const MAX_BYTES = 20 * 1024 * 1024;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_BYTES) {
      showToast("File melebihi 20 MB. Silakan pilih file lebih kecil.", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const token = typeof window !== "undefined" ? localStorage.getItem("mizan_token") : null;
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch("/api/upload-proof", {
        method: "POST",
        headers,
        credentials: "include",
        body: formData
      });
      const json = await res.json();
      if (res.ok && json.success && json.data?.proofUrl) {
        const info = {
          name: file.name,
          size: file.size,
          isImage,
          isVideo,
          url: json.data.proofUrl as string
        };
        setOverrideFile(info);
        if (onFileChange) onFileChange({ name: file.name, size: file.size, url: info.url });
        showToast("Bukti foto/video berhasil diunggah", "success");
      } else {
        showToast(json.message || "Gagal mengunggah bukti", "error");
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    } catch {
      showToast("Kendala jaringan saat mengunggah bukti", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = () => {
    setOverrideFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (onFileChange) onFileChange(null);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className={`w-full ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileChange}
        className="hidden"
        id={inputId}
      />

      {!selectedFile ? (
        <label
          htmlFor={inputId}
          className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-[#D4C9B5] rounded-2xl bg-[#FAF7F2] hover:bg-[#F5F1E8] cursor-pointer transition-colors text-center"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-7 h-7 text-[#1B4D3E] mb-2 animate-spin" />
              <span className="text-xs font-semibold text-[#1C2826]">Mengunggah bukti...</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-7 h-7 text-[#1B4D3E] mb-2" />
              <span className="text-xs font-semibold text-[#1C2826]">
                Unggah Foto atau Video Bukti
              </span>
              <span className="text-[11px] text-[#5C6B64] mt-1">
                Gambar atau video MP4/WebM. Maksimal 20 MB.
              </span>
            </>
          )}
        </label>
      ) : (
        <div className="p-3 rounded-2xl border border-[#1B4D3E]/30 bg-[#E8F0EC]/50 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-lg bg-[#1B4D3E] text-white flex items-center justify-center shrink-0">
                <FileCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C2826] truncate">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-[#5C6B64]">
                  {formatFileSize(selectedFile.size)} • Terunggah
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRemove}
              className="p-1.5 rounded-lg text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors"
              title="Hapus lampiran"
              aria-label="Hapus file"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {selectedFile.url && selectedFile.isImage && (
            <img
              src={selectedFile.url}
              alt={selectedFile.name}
              className="w-full max-h-40 object-cover rounded-xl border border-[#E2E8F0]"
            />
          )}
          {selectedFile.url && selectedFile.isVideo && (
            <video
              src={selectedFile.url}
              controls
              className="w-full max-h-44 rounded-xl border border-[#E2E8F0] bg-black"
            />
          )}
        </div>
      )}
    </div>
  );
}
