"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { LogoMark } from "@/components/widgets/Logo";
import { AdminActions } from "./AdminActions";

// Placeholder (roadmap 3.14): sections to build; each will load data through a requireAdmin-guarded server action.
const SECTIONS = ["catalog", "users", "ai"] as const;

export function AdminPage() {
  const t = useTranslations("admin");

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/home"
            aria-label="NextForma">
            <LogoMark className="size-9" />
          </Link>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
            <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
          </div>
        </div>
        <AdminActions />
      </header>

      <ul className="grid gap-3 sm:grid-cols-3">
        {SECTIONS.map((section) => (
          <li
            key={section}
            className="flex flex-col gap-1 rounded-xl bg-card p-5 ring-1 ring-border">
            <h2 className="font-semibold text-foreground">{t(`sections.${section}`)}</h2>
            <p className="text-sm text-muted-foreground">{t("soon")}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
