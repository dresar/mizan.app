"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { KmiCategoriesView } from "@/components/KmiCategoriesView";

export default function AdminKmiKategoriPage() {
  return (
    <RoleShell>
      <KmiCategoriesView />
    </RoleShell>
  );
}
