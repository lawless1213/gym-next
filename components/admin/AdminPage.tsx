"use client";

import { useTranslations } from "next-intl";
import type { AdminSection } from "./adminNav";

/**
 * Placeholder for an admin section (roadmap Stage 5): title, what the page is for and what it will hold.
 * Each section gets its real content later, loaded through requireAdmin-guarded server actions.
 */
export function AdminPage({ section }: { section: AdminSection }) {
  const t = useTranslations("admin");
  // Messages hold strings only, so the list is an object keyed "1", "2", … in display order.
  const planned = Object.values(t.raw(`pages.${section}.planned`) as Record<string, string>);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t(`nav.${section}`)}
          </h1>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {t("soon")}
          </span>
        </div>
        <p className="max-w-[65ch] text-sm text-muted-foreground sm:text-base">{t(`pages.${section}.description`)}</p>
      </header>

      <section
        aria-labelledby="admin-planned"
        className="rounded-xl bg-card p-5 ring-1 ring-border">
        <h2
          id="admin-planned"
          className="mb-3 font-semibold text-foreground">
          {t("planned")}
        </h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-muted-foreground marker:text-primary">
          {planned.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
