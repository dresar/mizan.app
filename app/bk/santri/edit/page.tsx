"use client";

import React, { Suspense } from "react";
import { SantriFormPage } from "@/components/SantriFormPage";

export default function BkSantriEditPage() {
  return (
    <Suspense fallback={null}>
      <SantriFormPage mode="edit" defaultBackHref="/bk/santri" />
    </Suspense>
  );
}
