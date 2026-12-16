"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { IconArrowLeft } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { centerInScroller } from "@/lib/dom/centerInScroller";
import { useAuth } from "@/hooks/useAuth";
import { LogoMark } from "@/components/widgets/Logo";
import { AdminActions } from "./AdminActions";
import { ADMIN_SECTIONS } from "./adminNav";

/** Admin navigation: a column on desktop, a scrollable row above the content on phones. */
export function AdminSidebar() {
  const t = useTranslations("admin");
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const centeredOnce = useRef(false);

  // On a phone the nav is a scrollable row: keep the current section in the middle.
  useEffect(() => {
    const nav = navRef.current;
    centerInScroller(nav, nav?.querySelector<HTMLElement>("[data-active]") ?? null, centeredOnce.current);
    centeredOnce.current = true;
  }, [pathname]);
  const { user } = useAuth();

  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b border-border bg-card p-4 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:gap-6 lg:border-r lg:border-b-0 lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/admin"
          className="flex items-center gap-3">
          <LogoMark className="size-9" />
          <span className="flex flex-col">
            <span className="font-display text-sm font-bold tracking-tight text-foreground">NextForma</span>
            <span className="text-xs text-muted-foreground">{t("title")}</span>
          </span>
        </Link>
        <div className="lg:hidden">
          <AdminActions />
        </div>
      </div>

      {/* Phones: who is signed in and the way back to the app (the desktop column has them at the bottom). */}
      <div className="flex items-center justify-between gap-3 lg:hidden">
        {user?.email && <span className="min-w-0 truncate text-sm font-semibold text-foreground">{user.email}</span>}
        <Link
          href="/home"
          className="ml-auto flex min-h-9 shrink-0 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <IconArrowLeft
            aria-hidden
            className="size-4"
          />
          {t("backToAppShort")}
        </Link>
      </div>

      <nav
        ref={navRef}
        aria-label={t("navLabel")}
        className="-mx-1 scrollbar-none overflow-x-auto lg:mx-0 lg:overflow-visible">
        <ul className="flex gap-1 px-1 lg:flex-col lg:px-0">
          {ADMIN_SECTIONS.map(({ key, href, icon: Icon }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return (
              <li key={key}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  data-active={active || undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                    active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}>
                  <Icon
                    aria-hidden
                    className={cn("size-5 shrink-0", active && "text-primary")}
                  />
                  {t(`nav.${key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto hidden flex-col gap-3 rounded-xl border border-border p-3 lg:flex">
        <AdminActions />
        {user?.email && (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">{user.email}</span>
            <span className="text-xs text-muted-foreground">{t("role")}</span>
          </div>
        )}
        <Link
          href="/home"
          className="flex min-h-9 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <IconArrowLeft
            aria-hidden
            className="size-4"
          />
          {t("backToApp")}
        </Link>
      </div>
    </aside>
  );
}
