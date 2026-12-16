"use client";

import { useTranslations } from "next-intl";
import { isKnownAction, type AdminLogEntry } from "@/lib/admin/admins";
import { isPremiumReason } from "@/lib/admin/subscriptions";

const STATUSES = ["draft", "published", "archived"];
const EQUIPMENT = ["bodyweight-only", "home-dumbbells", "gym"];

/** Readable text of an audit log entry: the action, its target and its details ("30 days, compensation"). */
export function useLogText() {
  const t = useTranslations("admin.admins.log");
  const tReasons = useTranslations("admin.users.card.reasons");
  const tStatus = useTranslations("admin.catalog.status");
  const tEquipment = useTranslations("components.equipmentGroups");

  const action = (entry: AdminLogEntry) => (isKnownAction(entry.action) ? t(`actions.${entry.action}`) : entry.action);

  const target = (entry: AdminLogEntry) => {
    const tg = entry.target;
    if (!tg) return "";
    if (tg.kind === "user") return tg.email ?? t("deletedUser", { uid: tg.uid.slice(0, 8) });
    return tg.name ? t("exercise", { name: tg.name }) : t("unknownExercise", { id: tg.id });
  };

  const details = (entry: AdminLogEntry) => {
    const d = entry.details;
    const parts: string[] = [];
    if (typeof d.days === "number") parts.push(t("details.days", { count: d.days }));
    if (typeof d.note === "string" && d.note) parts.push(isPremiumReason(d.note) ? tReasons(d.note) : d.note);
    if (typeof d.tries === "number") parts.push(t("details.tries", { count: d.tries }));
    if (typeof d.status === "string" && STATUSES.includes(d.status)) {
      parts.push(t("details.status", { status: tStatus(d.status) }));
    }
    if ("equipment" in d) {
      const value = d.equipment;
      parts.push(
        t("details.equipment", {
          equipment:
            typeof value === "string" && EQUIPMENT.includes(value) ? tEquipment(value) : t("details.equipmentNone"),
        }),
      );
    }
    if (d.bulk === true) parts.push(t("details.bulk"));
    // ai.limits: only the limits that changed, "from → to".
    for (const key of ["premiumDaily", "freeTries"] as const) {
      const from = d[`${key}From`];
      const to = d[`${key}To`];
      if (typeof from === "number" && typeof to === "number" && from !== to) {
        parts.push(t(`details.${key}`, { from, to }));
      }
    }
    return parts.join(", ");
  };

  return { action, target, details };
}
