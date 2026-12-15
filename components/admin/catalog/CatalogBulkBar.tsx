"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/shared/Button";
import { Select } from "@/components/shared/form/Select";
import { EXERCISE_EQUIPMENT } from "@/data/exercise";
import type { AdminCatalogItem } from "@/lib/admin/catalog";
import type { CatalogBulkChange } from "@/hooks/admin/useAdminCatalog";
import { ConfirmButton } from "../ConfirmButton";

const NONE = "none";

type CatalogBulkBarProps = {
  /** The selected exercises (all of them, also those hidden by the filters). */
  items: AdminCatalogItem[];
  busy: boolean;
  onApply: (change: CatalogBulkChange) => void;
  onClear: () => void;
};

/**
 * Actions for the selected exercises. Always shown (md and up) so the table doesn't jump when the selection starts or
 * ends; with nothing selected every control is disabled through the fieldset. Equipment applies at once (easy to change back); publish and archive change
 * what users see, so they ask first, and are disabled when no selected exercise would change.
 */
export function CatalogBulkBar({ items, busy, onApply, onClear }: CatalogBulkBarProps) {
  const t = useTranslations("admin.catalog.bulk");
  const tEquipment = useTranslations("components.equipmentGroups");
  const count = items.length;
  const empty = count === 0;
  const canPublish = items.some((item) => item.status !== "published");
  const canArchive = items.some((item) => item.status !== "archived");

  return (
    <fieldset
      aria-label={t("label")}
      disabled={empty}
      className={cn(
        "m-0 flex min-w-0 flex-wrap items-center gap-2 rounded-xl p-2 pl-4 ring-1 transition-colors",
        empty ? "bg-card ring-border" : "bg-primary/10 ring-primary/30",
      )}>
      <span
        className={cn(
          "mr-1 w-32 text-sm font-semibold whitespace-nowrap",
          empty ? "text-muted-foreground" : "text-foreground",
        )}
        aria-live="polite">
        {empty ? t("none") : t("selected", { count })}
      </span>
      <div className="max-w-52 min-w-36 flex-1">
        <Select
          input={{
            ariaLabel: t("equipment"),
            placeholder: t("equipment"),
            searchable: false,
            value: "",
            onChange: (value) => {
              if (value) onApply({ equipment: value === NONE ? null : (value as (typeof EXERCISE_EQUIPMENT)[number]) });
            },
            options: [
              ...EXERCISE_EQUIPMENT.map((e) => ({ value: e, label: tEquipment(e) })),
              { value: NONE, label: t("equipmentNone") },
            ],
          }}
        />
      </div>
      <ConfirmButton
        label={t("publish")}
        question={t("confirmPublish", { count })}
        disabled={empty || busy || !canPublish}
        onConfirm={() => onApply({ status: "published" })}
      />
      <ConfirmButton
        label={t("archive")}
        question={t("confirmArchive", { count })}
        disabled={empty || busy || !canArchive}
        tone="warning"
        onConfirm={() => onApply({ status: "archived" })}
      />
      <Button
        type="button"
        variant="ghost"
        className="ml-auto"
        disabled={empty}
        onClick={onClear}>
        {t("clear")}
      </Button>
    </fieldset>
  );
}
