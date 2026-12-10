"use client";

import { useTranslations } from "next-intl";
import { useAuth } from "@/hooks/useAuth";
import { HeaderActions } from "./ui/HeaderActions";

type HeaderProps = {
  page: string;
};

export function Header({ page }: HeaderProps) {
  const tPages = useTranslations();
  const { user } = useAuth();

  const title =
    page === "home"
      ? user && user.displayName
        ? tPages("home.header.user", { user: user.displayName })
        : tPages("home.header.guest")
      : tPages(`${page}.title`);
  const subtitle =
    page === "home" ? tPages(`home.header.welcome.${user ? "auth" : "unauth"}`) : tPages(`${page}.subtitle`);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-card/95 p-4">
      <div className="space-y-1">
        <h1 className="text-md font-display font-bold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        <p className="text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
      </div>
      <HeaderActions />
    </header>
  );
}
