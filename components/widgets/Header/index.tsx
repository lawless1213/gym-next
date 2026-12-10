"use client";

import { useLocale, useTranslations } from "next-intl";
import { setUserLocale } from "@/i18n/i18n-action";
import { IconUser, IconLogout, IconMoon, IconSun } from "@tabler/icons-react";
import { useAuth } from "@/hooks/useAuth";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useModal } from "@/components/modals/ModalProvider";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/shared/Tooltip";
import { Button } from "@/components/shared/Button";
import { setUserParams } from "@/lib/mutations/user";

type HeaderProps = {
  page: string;
};

export function Header({ page }: HeaderProps) {
  const t = useTranslations("components.header");
  const tPages = useTranslations();
  const tNotification = useTranslations("notification");
  const { open } = useModal();
  const locale = useLocale();
  const { user, logout } = useAuth();
  const { mounted, isDark, toggleTheme } = useAppTheme();
  // Locale we switched to; the toast is shown once it has actually been applied.
  const [requestedLocale, setRequestedLocale] = useState<string | null>(null);

  const userId = user?.uid;

  const title =
    page === "home"
      ? user && user.displayName
        ? tPages("home.header.user", { user: user.displayName })
        : tPages("home.header.guest")
      : tPages(`${page}.title`);
  const subtitle =
    page === "home" ? tPages(`home.header.welcome.${user ? "auth" : "unauth"}`) : tPages(`${page}.subtitle`);

  const handleLanguageChange = async () => {
    const newLocale = locale === "uk" ? "en" : "uk";
    try {
      await setUserParams({
        param: "language",
        value: newLocale,
        userId,
      });

      await setUserLocale(newLocale);
      setRequestedLocale(newLocale);
    } catch (error) {
      console.error("Failed to save language:", error);
    }
  };

  useEffect(() => {
    if (requestedLocale && requestedLocale === locale) {
      toast.info(tNotification("language.successChange"));
    }
  }, [locale, requestedLocale, tNotification]);

  const actions = [
    {
      id: "theme",
      show: mounted,
      onClick: toggleTheme,
      tooltip: isDark ? t("lightTheme") : t("darkTheme"),
      icon: isDark ? <IconSun className="size-5" /> : <IconMoon className="size-5" />,
    },
    {
      id: "lang",
      show: true,
      onClick: handleLanguageChange,
      tooltip: t("changeLang"),
      icon: <span className="text-sm font-bold">{(locale === "uk" ? "en" : "uk").toUpperCase()}</span>,
    },
    {
      id: "auth",
      show: true,
      onClick: user ? logout : () => open("auth"),
      tooltip: user ? t("logout") : t("login"),
      icon: user ? <IconLogout className="size-5" /> : <IconUser className="size-5" />,
    },
  ];

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-card/95 p-4">
      <div className="space-y-1">
        <h1 className="text-md font-display font-bold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        <p className="text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
      </div>

      <div className="flex gap-1">
        {actions
          .filter((action) => action.show)
          .map((action) => (
            <Tooltip key={action.id}>
              <TooltipTrigger asChild>
                <Button
                  size="icon-lg"
                  variant="outline"
                  aria-label={action.tooltip}
                  onClick={action.onClick}>
                  {action.icon}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{action.tooltip}</TooltipContent>
            </Tooltip>
          ))}
      </div>
    </header>
  );
}
