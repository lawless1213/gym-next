"use client";

import { useTranslations } from "next-intl";
import { IconLogout, IconUser } from "@tabler/icons-react";
import { useAuth } from "@/hooks/useAuth";
import { useModal } from "@/components/modals/ModalProvider";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { setUserParams } from "@/lib/mutations/user";
import { HeaderActionButton } from "./HeaderActionButton";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";

/** App header actions: theme and language (saved to the user's settings) + log in / log out. */
export function HeaderActions() {
  const t = useTranslations("components.header");
  const { open } = useModal();
  const { user, logout } = useAuth();
  const { updateParam } = useUserPreferences();

  return (
    <div className="flex gap-1">
      <ThemeToggle onChange={(theme) => updateParam("theme", theme)} />
      <LanguageToggle
        onChange={async (language) => {
          // Guests only get the cookie; signed-in users also keep it in their settings.
          if (user) await setUserParams({ param: "language", value: language, userId: user.uid });
        }}
      />
      <HeaderActionButton
        label={user ? t("logout") : t("login")}
        onClick={user ? logout : () => open("auth")}>
        {user ? <IconLogout className="size-5" /> : <IconUser className="size-5" />}
      </HeaderActionButton>
    </div>
  );
}
