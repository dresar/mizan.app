"use client";

import React, { Suspense } from "react";
import { SantriDetailClient } from "@/components/SantriDetailClient";

export default function BkSantriDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F5F1E8]">
          <div className="w-8 h-8 rounded-full border-2 border-[#1B4D3E] border-t-transparent animate-spin" />
        </div>
      }
    >
      <SantriDetailClient mode="bk" />
    </Suspense>
  );
}
