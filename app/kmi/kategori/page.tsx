"use client";

import React from "react";
import { RoleShell } from "@/components/RoleShell";
import { KmiCategoriesView } from "@/components/KmiCategoriesView";

export default function KmiKategoriPage() {
  return (
    <RoleShell>
      <KmiCategoriesView />
    </RoleShell>
  );
}
