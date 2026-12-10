"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { IconMoon, IconSun } from "@tabler/icons-react";
import type { AppTheme } from "@/hooks/useAppTheme";
import { HeaderActionButton } from "./HeaderActionButton";

const noopSubscribe = () => () => {};

type ThemeToggleProps = {
  /** Called after the theme switched, e.g. to save it to the user's settings. */
  onChange?: (theme: AppTheme) => void;
};

/**
 * Light/dark switch. Only needs next-themes (root layout), so it works on the landing page too;
 * the app passes `onChange` to persist the choice.
 */
export function ThemeToggle({ onChange }: ThemeToggleProps) {
  const t = useTranslations("components.header");
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is known only in the browser: render nothing on the server and during hydration.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  if (!mounted) return null;

  const isDark = resolvedTheme === "dark";
  const label = isDark ? t("lightTheme") : t("darkTheme");

  return (
    <HeaderActionButton
      label={label}
      onClick={() => {
        const next = isDark ? "light" : "dark";
        setTheme(next);
        onChange?.(next);
      }}>
      {isDark ? <IconSun className="size-5" /> : <IconMoon className="size-5" />}
    </HeaderActionButton>
  );
}
