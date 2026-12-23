"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { AnalyticsEwsView } from "@/components/AnalyticsEwsView";

export default function KmiAnalitikPage() {
  return (
    <RoleShell>
      <AnalyticsEwsView
        mode="KMI"
        title="Analitik KBM & Early Warning Kelayakan Ujian KMI"
        subtitle="Pemantauan tren kehadiran jam pelajaran, deteksi dini mapel kritis, dan pencegahan ketidaklayakan ujian"
      />
    </RoleShell>
  );
}
