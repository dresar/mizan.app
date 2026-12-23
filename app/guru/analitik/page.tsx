"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { AnalyticsEwsView } from "@/components/AnalyticsEwsView";

export default function GuruAnalitikPage() {
  return (
    <RoleShell>
      <AnalyticsEwsView
        mode="GURU"
        title="Analitik Tren & Deteksi Dini Santri"
        subtitle="Ringkasan tren akhlak, sholat berjamaah, dan daftar santri prioritas binaan di unit Anda"
      />
    </RoleShell>
  );
}
