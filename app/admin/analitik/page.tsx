"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { AnalyticsEwsView } from "@/components/AnalyticsEwsView";

export default function AdminAnalitikPage() {
  return (
    <RoleShell>
      <AnalyticsEwsView
        mode="ALL"
        title="Analitik Tren & Early Warning System (EWS)"
        subtitle="Pantauan eksekutif tren kedisiplinan, sholat 7 waktu, kelayakan ujian KMI, dan deteksi dini risiko SP seluruh pondok"
      />
    </RoleShell>
  );
}
