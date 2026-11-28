"use client";

import React, { Suspense } from "react";
import { SantriFormPage } from "@/components/SantriFormPage";

export default function AdminSantriTambahPage() {
  return (
    <Suspense fallback={null}>
      <SantriFormPage mode="add" defaultBackHref="/admin/santri" />
    </Suspense>
  );
}
