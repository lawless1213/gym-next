"use client";

import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { catalogName, type AdminCatalogItem } from "@/lib/admin/catalog";
import { CatalogThumb, IssuesIcon, StatusDot } from "./CatalogParts";

/** Phone list (below md): two-line rows; a tap opens the editor as its own screen. No selection here. */
export function CatalogMobileList({ items, onOpen }: { items: AdminCatalogItem[]; onOpen: (id: string) => void }) {
  const t = useTranslations("admin.catalog");
  const tMuscles = useTranslations("components.muscleGroups");
  const tEquipment = useTranslations("components.equipmentGroups");
  const locale = useLocale();

  return (
    <ul className="flex flex-col rounded-xl bg-card px-3 ring-1 ring-border">
      {items.map((item) => {
        const meta = [
          item.muscleGroups.map((m) => tMuscles(m)).join(", "),
          item.equipment ? tEquipment(item.equipment) : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li
            key={item.id}
            className="border-b border-border/60 last:border-b-0">
            <button
              type="button"
              onClick={() => onOpen(item.id)}
              className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
              <CatalogThumb
                src={item.imageUrl}
                size={36}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={cn(
                    "truncate text-sm font-semibold",
                    item.status === "archived" ? "text-muted-foreground" : "text-foreground",
                  )}>
                  {catalogName(item, locale) || t("untitled")}
                </span>
                {meta && <span className="truncate text-xs text-muted-foreground">{meta}</span>}
              </span>
              <IssuesIcon item={item} />
              <StatusDot status={item.status} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
