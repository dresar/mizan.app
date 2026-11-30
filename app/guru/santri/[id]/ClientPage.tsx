"use client";

import React, { Suspense } from "react";
import { SantriDetailClient } from "@/components/SantriDetailClient";

export default function GuruSantriDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2F5] flex items-center justify-center p-6 text-xs text-[#5C6B64]">
          Memuat profil santri...
        </div>
      }
    >
      <SantriDetailClient mode="guru" />
    </Suspense>
  );
}
