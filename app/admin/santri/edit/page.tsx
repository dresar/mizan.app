"use client";

import React, { Suspense } from "react";
import { SantriFormPage } from "@/components/SantriFormPage";

export default function AdminSantriEditPage() {
  return (
    <Suspense fallback={null}>
      <SantriFormPage mode="edit" defaultBackHref="/admin/santri" />
    </Suspense>
  );
}
