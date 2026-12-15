"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPlus } from "@tabler/icons-react";
import { Tabs } from "@/components/shared/Tabs";
import { Input } from "@/components/shared/form/Input";
import { Select } from "@/components/shared/form/Select";
import { Button } from "@/components/shared/Button";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { cn } from "@/lib/utils";
import { useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { useAdminCatalog, useBulkUpdateCatalog, type CatalogBulkChange } from "@/hooks/admin/useAdminCatalog";
import { EXERCISE_EQUIPMENT, MUSCLE_GROUPS } from "@/data/exercise";
import {
  CATALOG_FILTERS,
  CATALOG_PAGE_SIZE,
  CATALOG_SORTS,
  matchesCatalogFilter,
  rangeIds,
  sortCatalog,
  type CatalogEquipmentFilter,
  type CatalogFilter,
  type CatalogSort,
} from "@/lib/admin/catalog";
import type { MuscleGroup } from "@/types/common";
import { CatalogTable } from "./CatalogTable";
import { CatalogMobileList } from "./CatalogMobileList";
import { CatalogBulkBar } from "./CatalogBulkBar";
import { CatalogEditor } from "./CatalogEditor";

const NEW_ID = "new";
const WIDE = "(min-width: 1440px)"; // `min-[1440px]:`: list and editor side by side

/** Esc clears the selection, unless it was meant for a field, an open menu or a dialog. */
function isEscForSelection(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  const target = event.target as HTMLElement | null;
  return !target?.closest("input, textarea, select, [role=combobox], [role=listbox], [role=dialog]");
}

/**
 * Admin "Exercise catalog" (roadmap 5.2): a compact table with search, filters, sorting and bulk actions, and the
 * editor beside it (1440 px and up) or instead of it (smaller screens). The open exercise lives in the URL (`?id=`,
 * `?id=new`); the selection lives only in memory and survives filter changes.
 */
export function AdminCatalogPage() {
  const t = useTranslations("admin");
  const tMuscles = useTranslations("components.muscleGroups");
  const tEquipment = useTranslations("components.equipmentGroups");
  const locale = useLocale();
  const errorMessage = useAdminErrorMessage();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openId = searchParams.get("id");

  const [filter, setFilter] = useState<CatalogFilter>("all");
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | "">("");
  const [equipment, setEquipment] = useState<CatalogEquipmentFilter>("");
  const [sort, setSort] = useState<CatalogSort>("name");
  const [limit, setLimit] = useState(CATALOG_PAGE_SIZE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [anchor, setAnchor] = useState<string | null>(null);

  const catalog = useAdminCatalog();
  const bulk = useBulkUpdateCatalog();
  const all = useMemo(() => catalog.data ?? [], [catalog.data]);
  const sorted = useMemo(() => sortCatalog(all, locale, sort), [all, locale, sort]);
  const counts = useMemo(
    () =>
      Object.fromEntries(
        CATALOG_FILTERS.map((f) => [
          f,
          all.filter((item) => matchesCatalogFilter(item, { filter: f, query: "", muscle: "" })).length,
        ]),
      ) as Record<CatalogFilter, number>,
    [all],
  );
  const filtered = sorted.filter((item) => matchesCatalogFilter(item, { filter, query, muscle, equipment }));
  const shown = filtered.slice(0, limit);
  const openItem = openId && openId !== NEW_ID ? (all.find((item) => item.id === openId) ?? null) : null;
  const selectedItems = all.filter((item) => selected.has(item.id));

  // Any filter change starts from the first page again.
  const changeFilter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setLimit(CATALOG_PAGE_SIZE);
    };

  const setOpen = (id: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set("id", id);
    else params.delete("id");
    const qs = params.toString();
    // History API instead of router.replace: no server round trip on every open/close.
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    // Below 1440 px the editor replaces the list: start it at the top.
    if (id && !window.matchMedia(WIDE).matches) window.scrollTo({ top: 0 });
  };

  const select = (id: string, range: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (range) {
        for (const rid of rangeIds(
          shown.map((item) => item.id),
          anchor,
          id,
        ))
          next.add(rid);
      } else if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setAnchor(id);
  };

  const selectAllShown = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      const allShown = shown.length > 0 && shown.every((item) => prev.has(item.id));
      for (const item of shown) {
        if (allShown) next.delete(item.id);
        else next.add(item.id);
      }
      return next;
    });

  const clearSelection = () => {
    setSelected(new Set());
    setAnchor(null);
  };

  useEffect(() => {
    if (selected.size === 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (isEscForSelection(event)) {
        setSelected(new Set());
        setAnchor(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected.size]);

  const applyBulk = (change: CatalogBulkChange) =>
    bulk.mutate(
      { ids: [...selected], change },
      {
        onSuccess: ({ updated, missing }) => {
          // Exercises that couldn't be updated stay selected.
          setSelected(new Set(missing));
          if (missing.length === 0) toast.success(t("catalog.bulk.done", { count: updated.length }));
          else
            toast.warning(
              t("catalog.bulk.partial", { updated: updated.length, total: updated.length + missing.length }),
            );
        },
      },
    );

  return (
    <div className="mx-auto grid w-full max-w-7xl items-start gap-6 min-[1440px]:grid-cols-[minmax(0,1fr)_22rem]">
      <div className={cn("min-w-0 flex-col gap-4", openId ? "hidden min-[1440px]:flex" : "flex")}>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("nav.catalog")}
            </h1>
            <p className="text-sm text-muted-foreground sm:text-base">{t("catalog.description")}</p>
          </div>
          <Button
            type="button"
            disabled={openId === NEW_ID}
            onClick={() => setOpen(NEW_ID)}>
            <IconPlus aria-hidden />
            {t("catalog.new")}
          </Button>
        </header>

        <div className="grid gap-2 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <Input
              input={{
                type: "search",
                placeholder: t("catalog.search"),
                "aria-label": t("catalog.search"),
                value: query,
                onChange: (e) => changeFilter(setQuery)(e.target.value),
                withoutError: true,
                autoComplete: "off",
              }}
            />
          </div>
          <Select
            input={{
              ariaLabel: t("catalog.muscleFilter"),
              value: muscle,
              onChange: (value) => changeFilter(setMuscle)(value as MuscleGroup | ""),
              options: [
                { value: "", label: t("catalog.muscleAll") },
                ...MUSCLE_GROUPS.map((m) => ({ value: m, label: tMuscles(m) })),
              ],
            }}
          />
          <Select
            input={{
              ariaLabel: t("catalog.equipmentFilter"),
              searchable: false,
              value: equipment,
              onChange: (value) => changeFilter(setEquipment)(value as CatalogEquipmentFilter),
              options: [
                { value: "", label: t("catalog.equipmentAny") },
                ...EXERCISE_EQUIPMENT.map((e) => ({ value: e, label: tEquipment(e) })),
                { value: "none", label: t("catalog.equipmentNotSet") },
              ],
            }}
          />
          <Select
            input={{
              ariaLabel: t("catalog.sortLabel"),
              searchable: false,
              value: sort,
              onChange: (value) => changeFilter(setSort)(value as CatalogSort),
              options: CATALOG_SORTS.map((s) => ({ value: s, label: t(`catalog.sort.${s}`) })),
            }}
          />
        </div>

        <Tabs
          items={CATALOG_FILTERS.map((id) => ({
            id,
            label: catalog.data ? `${t(`catalog.filters.${id}`)} ${counts[id]}` : t(`catalog.filters.${id}`),
          }))}
          activeTab={filter}
          onChange={changeFilter(setFilter)}
          tabsClasses="scrollbar-none overflow-x-auto">
          {catalog.isLoading ? (
            <div
              role="status"
              className="flex flex-col gap-1">
              {Array.from({ length: 8 }, (_, i) => (
                <SkeletonBone
                  key={i}
                  height={44}
                  br={8}
                />
              ))}
            </div>
          ) : catalog.isError ? (
            <div className="flex flex-col items-start gap-3 rounded-xl bg-card p-5 ring-1 ring-border">
              <p className="text-sm text-destructive">{errorMessage(catalog.error)}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => catalog.refetch()}>
                {t("catalog.retry")}
              </Button>
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <CatalogBulkBar
                  items={selectedItems}
                  busy={bulk.isPending}
                  onApply={applyBulk}
                  onClear={clearSelection}
                />
              </div>
              {shown.length === 0 ? (
                <p className="rounded-xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-border">
                  {t("catalog.empty")}
                </p>
              ) : (
                <>
                  <div className="hidden md:block">
                    <CatalogTable
                      items={shown}
                      selected={selected}
                      onSelect={select}
                      onSelectAll={selectAllShown}
                      openId={openId}
                      onOpen={setOpen}
                    />
                  </div>
                  <div className="md:hidden">
                    <CatalogMobileList
                      items={shown}
                      onOpen={setOpen}
                    />
                  </div>
                </>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
                <span>{t("catalog.shown", { shown: shown.length, total: filtered.length })}</span>
                {filtered.length > shown.length && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLimit((l) => l + CATALOG_PAGE_SIZE)}>
                    {t("catalog.showMore", { count: Math.min(CATALOG_PAGE_SIZE, filtered.length - shown.length) })}
                  </Button>
                )}
                <span className="hidden text-xs md:inline">{t("catalog.keysHint")}</span>
              </div>
            </>
          )}
        </Tabs>
      </div>

      <aside
        aria-label={t("catalog.editor.label")}
        className={cn(
          // Sticky at the shell's lg padding (2.5rem) and exactly a screen minus that padding tall, so the panel itself
          // never makes the page longer; overscroll-contain keeps the form's own scroll from dragging the page along.
          "min-w-0 min-[1440px]:sticky min-[1440px]:top-10 min-[1440px]:max-h-[calc(100dvh-5rem)] min-[1440px]:overflow-y-auto min-[1440px]:overscroll-contain",
          openId ? "block" : "hidden min-[1440px]:block",
        )}>
        {openId === NEW_ID ? (
          <CatalogEditor
            key={NEW_ID}
            item={null}
            onCreated={(id) => {
              // Show the new draft: the filters may hide it.
              setFilter("all");
              setQuery("");
              setMuscle("");
              setEquipment("");
              setOpen(id);
            }}
            onCancel={() => setOpen(null)}
          />
        ) : openItem ? (
          <CatalogEditor
            key={openItem.id}
            item={openItem}
            onCreated={setOpen}
            onCancel={() => setOpen(null)}
          />
        ) : openId && catalog.isLoading ? (
          <SkeletonBone
            height={480}
            br={12}
          />
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            <p>{openId && catalog.data ? t("catalog.notFound") : t("catalog.pickHint")}</p>
            {openId && (
              <Button
                type="button"
                variant="outline"
                className="min-[1440px]:hidden"
                onClick={() => setOpen(null)}>
                {t("catalog.backToList")}
              </Button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
