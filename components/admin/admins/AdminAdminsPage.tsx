"use client";

import { useTranslations } from "next-intl";
import { AdminsSection } from "./AdminsSection";
import { LogSection } from "./LogSection";

/** Admin "Admins" (roadmap 5.5): who has admin rights, granting / revoking them, and the audit log. */
export function AdminAdminsPage() {
  const t = useTranslations("admin");
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("nav.admins")}
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">{t("admins.description")}</p>
      </header>
      <AdminsSection />
      <LogSection />
    </div>
  );
}
