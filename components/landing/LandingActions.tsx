"use client";

import { useTranslations } from "next-intl";
import { TooltipProvider } from "@/components/shared/Tooltip";
import { LanguageToggle } from "@/components/widgets/Header/ui/LanguageToggle";
import { ThemeToggle } from "@/components/widgets/Header/ui/ThemeToggle";
import { buttonVariants } from "../shared/Button";
import Link from "next/link";

// Theme and language without Firebase: choices live in localStorage (theme) and the locale cookie.
// The landing has no app providers, so it brings its own TooltipProvider.
export function LandingActions() {
  const t = useTranslations("landing.header");

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex gap-1">
        <ThemeToggle />
        <LanguageToggle />
        <Link
          href="/home?auth=login"
          className={buttonVariants({ variant: "outline" })}>
          {t("login")}
        </Link>
      </div>
    </TooltipProvider>
  );
}
