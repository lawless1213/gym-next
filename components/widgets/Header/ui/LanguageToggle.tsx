"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { setUserLocale } from "@/i18n/i18n-action";
import type { AppLocale } from "@/i18n/locales";
import { HeaderActionButton } from "./HeaderActionButton";

type LanguageToggleProps = {
  /** Called before the locale cookie is set, e.g. to save the language to the user's settings. */
  onChange?: (locale: AppLocale) => Promise<void>;
};

/** uk ⇄ en switch. Works without Firebase (landing); the app passes `onChange` to persist the choice. */
export function LanguageToggle({ onChange }: LanguageToggleProps) {
  const t = useTranslations("components.header");
  const tNotification = useTranslations("notification");
  const locale = useLocale();
  // Locale we switched to; the toast is shown once it has actually been applied.
  const [requestedLocale, setRequestedLocale] = useState<string | null>(null);

  useEffect(() => {
    // No Toaster on the landing page, so this only shows in the app.
    if (requestedLocale && requestedLocale === locale) {
      toast.info(tNotification("language.successChange"));
    }
  }, [locale, requestedLocale, tNotification]);

  const handleClick = async () => {
    const next: AppLocale = locale === "uk" ? "en" : "uk";
    try {
      await onChange?.(next);
      await setUserLocale(next);
      setRequestedLocale(next);
    } catch (error) {
      console.error("Failed to save language:", error);
    }
  };

  return (
    <HeaderActionButton
      label={t("changeLang")}
      onClick={handleClick}>
      <span className="text-sm font-bold">{(locale === "uk" ? "en" : "uk").toUpperCase()}</span>
    </HeaderActionButton>
  );
}
