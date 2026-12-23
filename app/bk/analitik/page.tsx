"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { AnalyticsEwsView } from "@/components/AnalyticsEwsView";

export default function BkAnalitikPage() {
  return (
    <RoleShell>
      <AnalyticsEwsView
        mode="PENGASUHAN"
        title="Analitik Pengasuhan & Early Warning System (EWS)"
        subtitle="Deteksi dini santri rawan SP, kepatuhan sholat berjamaah, dan tren pembinaan unit Anda"
      />
    </RoleShell>
  );
}
