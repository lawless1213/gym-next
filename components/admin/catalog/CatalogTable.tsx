"use client";

import { useEffect, useRef } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { catalogName, type AdminCatalogItem } from "@/lib/admin/catalog";
import { CatalogThumb, IssuesIcon, StatusDot } from "./CatalogParts";

type CatalogTableProps = {
  items: AdminCatalogItem[];
  selected: ReadonlySet<string>;
  /** `range`: Shift was held — select everything from the last clicked row. */
  onSelect: (id: string, range: boolean) => void;
  onSelectAll: () => void;
  openId: string | null;
  onOpen: (id: string) => void;
};

/**
 * Compact catalog table (md and up): one 44 px row per exercise. A click on the row opens it in the editor, the
 * checkbox only selects it. ↑/↓ on a row's name button move to the next or previous exercise and open it.
 */
export function CatalogTable({ items, selected, onSelect, onSelectAll, openId, onOpen }: CatalogTableProps) {
  const t = useTranslations("admin.catalog");
  const tMuscles = useTranslations("components.muscleGroups");
  const tEquipment = useTranslations("components.equipmentGroups");
  const format = useFormatter();
  const locale = useLocale();
  const allRef = useRef<HTMLInputElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const selectedHere = items.filter((item) => selected.has(item.id)).length;
  const all = items.length > 0 && selectedHere === items.length;
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = selectedHere > 0 && !all;
  }, [selectedHere, all]);

  const move = (event: React.KeyboardEvent, index: number) => {
    const next = event.key === "ArrowDown" ? index + 1 : event.key === "ArrowUp" ? index - 1 : -1;
    if (next < 0 || next >= items.length) return;
    event.preventDefault();
    buttons.current.get(items[next].id)?.focus();
    onOpen(items[next].id);
  };

  return (
    <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-border">
      <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th
              scope="col"
              className="h-9 w-11 border-b border-border px-3 font-semibold">
              <input
                ref={allRef}
                type="checkbox"
                aria-label={t("table.selectAll")}
                checked={all}
                onChange={onSelectAll}
                className="size-4 cursor-pointer accent-primary"
              />
            </th>
            <th
              scope="col"
              className="border-b border-border px-2 font-semibold">
              {t("table.exercise")}
            </th>
            <th
              scope="col"
              className="w-[19%] border-b border-border px-2 font-semibold">
              {t("table.muscles")}
            </th>
            <th
              scope="col"
              className="w-[12%] border-b border-border px-2 font-semibold">
              {t("table.equipment")}
            </th>
            <th
              scope="col"
              className="w-[18%] border-b border-border px-2 font-semibold">
              {t("table.status")}
            </th>
            <th
              scope="col"
              className="w-[9%] border-b border-border px-2 font-semibold">
              {t("table.updated")}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const name = catalogName(item, locale) || t("untitled");
            const other = locale === "en" ? item.name.uk : item.name.en;
            const muscles = item.muscleGroups.map((m) => tMuscles(m)).join(", ");
            const equipment = item.equipment ? tEquipment(item.equipment) : "—";
            const isOpen = item.id === openId;
            const isSelected = selected.has(item.id);
            const cell = "h-11 border-b border-border/60 px-2 align-middle";
            return (
              <tr
                key={item.id}
                onClick={() => onOpen(item.id)}
                className={cn(
                  "cursor-pointer transition-colors [&:last-child>*]:border-b-0",
                  isOpen ? "bg-primary/10" : isSelected ? "bg-secondary/70" : "hover:bg-secondary/40",
                )}>
                <td
                  className={cn(cell, "px-3")}
                  onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={t("table.select", { name })}
                    checked={isSelected}
                    // onClick, not onChange: only the click event says whether Shift was held.
                    onClick={(e) => onSelect(item.id, e.shiftKey)}
                    onChange={() => {}}
                    className="size-4 cursor-pointer accent-primary"
                  />
                </td>
                <th
                  scope="row"
                  className={cn(cell, "text-left font-normal")}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <CatalogThumb
                      src={item.imageUrl}
                      size={28}
                    />
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) buttons.current.set(item.id, el);
                        else buttons.current.delete(item.id);
                      }}
                      aria-current={isOpen || undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpen(item.id);
                      }}
                      onKeyDown={(e) => move(e, index)}
                      className="flex min-w-0 items-baseline gap-2 rounded text-left focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                      <span
                        className={cn(
                          "truncate font-semibold",
                          item.status === "archived" ? "text-muted-foreground" : "text-foreground",
                        )}>
                        {name}
                      </span>
                      {other && other !== name && (
                        <span className="truncate text-xs text-muted-foreground">{other}</span>
                      )}
                    </button>
                    <IssuesIcon item={item} />
                  </span>
                </th>
                <td className={cell}>
                  <span
                    className="block truncate text-muted-foreground"
                    title={muscles}>
                    {muscles || "—"}
                  </span>
                </td>
                <td className={cell}>
                  <span
                    className="block truncate text-muted-foreground"
                    title={equipment}>
                    {equipment}
                  </span>
                </td>
                <td className={cn(cell, "overflow-hidden text-muted-foreground")}>
                  <span className="block truncate">
                    <StatusDot
                      status={item.status}
                      label
                    />
                  </span>
                </td>
                <td className={cn(cell, "text-xs whitespace-nowrap text-muted-foreground")}>
                  {item.updatedAt ? format.dateTime(item.updatedAt, { day: "numeric", month: "short" }) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
