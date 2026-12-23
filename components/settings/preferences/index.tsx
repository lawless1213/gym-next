"use client";

import { useTranslations } from "next-intl";
import SettingsSection from "../SettingsSection";
import Appearance from "./contents/Appearance";
import UserPreferences from "./contents/UserPreferences";
import { IconSparkles, IconSettingsSpark, IconBell, IconDatabaseExport } from "@tabler/icons-react";
import Notifications from "./contents/Notifications";
import ExportHistory from "./contents/ExportHistory";

export default function Profile() {
  const t = useTranslations("settings.preferences");

  const sectionItems = [
    {
      id: "appearance",
      label: t("appearance.title"),
      icon: IconSparkles,
      text: t("appearance.text"),
      content: <Appearance />,
    },
    {
      id: "userPreferences",
      label: t("user.title"),
      icon: IconSettingsSpark,
      text: t("user.text"),
      content: <UserPreferences />,
    },
    {
      id: "notifications",
      label: t("notifications.title"),
      icon: IconBell,
      text: t("notifications.text"),
      content: <Notifications />,
    },
    {
      id: "data",
      label: t("data.title"),
      icon: IconDatabaseExport,
      text: t("data.text"),
      content: <ExportHistory />,
    },
  ];

  return (
    <div className="space-y-4">
      {sectionItems.map((item) => (
        <SettingsSection
          key={item.label}
          icon={item.icon}
          label={item.label}
          text={item.text}
          content={item.content}
        />
      ))}
    </div>
  );
}
