"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { IconAlertTriangle, IconBarbell } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import type { AdminCatalogItem } from "@/lib/admin/catalog";
import type { ExerciseStatus } from "@/types/exercise";

// Small pieces shared by the catalog table, the phone list and the editor.

const STATUS_DOT: Record<ExerciseStatus, string> = {
  published: "bg-primary",
  draft: "bg-amber-400",
  archived: "bg-muted-foreground",
};

export function CatalogThumb({ src, size, alt = "" }: { src: string | null; size: number; alt?: string }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary"
      style={{ width: size, height: size }}>
      {src ? (
        // Catalog images come from Storage (and may be a local preview of a new file), so they skip optimization.
        <Image
          src={src}
          alt={alt}
          width={size}
          height={size}
          unoptimized
          className="size-full object-contain"
        />
      ) : (
        <IconBarbell
          aria-hidden
          className="size-1/2 text-muted-foreground"
        />
      )}
    </span>
  );
}

/** Status as a coloured dot; with `label` the status name follows it, without it the dot carries an accessible name. */
export function StatusDot({ status, label = false }: { status: ExerciseStatus; label?: boolean }) {
  const t = useTranslations("admin.catalog.status");
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        role={label ? undefined : "img"}
        aria-hidden={label || undefined}
        aria-label={label ? undefined : t(status)}
        className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status])}
      />
      {label && t(status)}
    </span>
  );
}

/** Warning icon for an exercise that needs fixes; the reasons are its tooltip and accessible name. */
export function IssuesIcon({ item }: { item: AdminCatalogItem }) {
  const t = useTranslations("admin.catalog");
  if (item.issues.length === 0) return null;
  const text = t("needsFix", { list: item.issues.map((issue) => t(`issues.${issue}`)).join(", ") });
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      className="flex shrink-0 text-amber-500">
      <IconAlertTriangle
        aria-hidden
        className="size-4"
      />
    </span>
  );
}
