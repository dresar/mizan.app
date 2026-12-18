"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { KmiKurikulumView } from "@/components/KmiKurikulumView";

export default function AdminKmiKurikulumPage() {
  return (
    <RoleShell>
      <KmiKurikulumView />
    </RoleShell>
  );
}
