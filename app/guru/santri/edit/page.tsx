"use client";

import React, { Suspense } from "react";
import { SantriFormPage } from "@/components/SantriFormPage";

export default function GuruSantriEditPage() {
  return (
    <Suspense fallback={null}>
      <SantriFormPage mode="edit" defaultBackHref="/guru/santri" />
    </Suspense>
  );
}
