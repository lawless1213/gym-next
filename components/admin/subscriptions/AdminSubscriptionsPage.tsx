"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { IconChevronRight } from "@tabler/icons-react";
import { Tabs } from "@/components/shared/Tabs";
import { Input } from "@/components/shared/form/Input";
import { Button } from "@/components/shared/Button";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { cn } from "@/lib/utils";
import { useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { useAdminSubscriptions } from "@/hooks/admin/useAdminSubscriptions";
import {
  SUBSCRIPTION_FILTERS,
  matchesSubscriptionFilter,
  sortSubscriptions,
  subscriptionStats,
  type AdminSubscriptionRow,
  type SubscriptionFilter,
  type SubscriptionState,
  isPremiumReason,
  EXPIRING_DAYS,
  RECENTLY_EXPIRED_DAYS,
} from "@/lib/admin/subscriptions";
import { GrantPremiumForm } from "./GrantPremiumForm";

const STATE_CLASSES: Record<SubscriptionState, string> = {
  active: "bg-primary text-primary-foreground",
  expiring: "bg-amber-400/15 text-amber-500",
  expired: "bg-secondary text-muted-foreground",
};

/**
 * Admin "Subscriptions": an overview of manual Premium until payments exist (roadmap 4.1 / 5.6) — counters, who has
 * it and when it ends, and a grant form. A row opens the user's card in the Users section for extend / cancel.
 */
export function AdminSubscriptionsPage() {
  const t = useTranslations("admin.subscriptions");
  const tNav = useTranslations("admin.nav");
  const tReasons = useTranslations("admin.users.card.reasons");
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const subs = useAdminSubscriptions();
  const [filter, setFilter] = useState<SubscriptionFilter>("active");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => sortSubscriptions(subs.data?.rows ?? []), [subs.data]);
  const stats = useMemo(() => subscriptionStats(rows), [rows]);
  const counts = useMemo(
    () =>
      Object.fromEntries(
        SUBSCRIPTION_FILTERS.map((f) => [f, rows.filter((r) => matchesSubscriptionFilter(r, f, "")).length]),
      ) as Record<SubscriptionFilter, number>,
    [rows],
  );
  const shown = rows.filter((r) => matchesSubscriptionFilter(r, filter, query));

  const source = (row: AdminSubscriptionRow) =>
    row.source === "payment"
      ? t("source.payment")
      : row.source === "manual"
        ? [t("source.manual"), row.note ? (isPremiumReason(row.note) ? tReasons(row.note) : row.note) : null]
            .filter(Boolean)
            .join(" · ")
        : "—";
  const until = (row: AdminSubscriptionRow) =>
    row.expiresAt === null ? t("noEnd") : format.dateTime(row.expiresAt, { dateStyle: "medium" });
  const userHref = (row: AdminSubscriptionRow) =>
    `/admin/users?${new URLSearchParams({ q: row.email ?? row.uid, uid: row.uid }).toString()}`;

  const cards = [
    { label: t("stats.active"), value: stats.active, tone: "text-foreground" },
    { label: t("stats.expiring", { days: EXPIRING_DAYS }), value: stats.expiring, tone: "text-amber-500" },
    { label: t("stats.granted"), value: subs.data?.grantedThisMonth ?? 0, tone: "text-foreground" },
    {
      label: t("stats.expired", { days: RECENTLY_EXPIRED_DAYS }),
      value: stats.recentlyExpired,
      tone: "text-muted-foreground",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {tNav("subscriptions")}
        </h1>
        <p className="max-w-[70ch] text-sm text-muted-foreground sm:text-base">{t("description")}</p>
      </header>

      <section
        aria-label={t("stats.label")}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="flex flex-col gap-1 rounded-xl bg-card p-4 ring-1 ring-border">
            <span className="text-xs text-muted-foreground sm:text-sm">{card.label}</span>
            {subs.isLoading ? (
              <SkeletonBone
                width="3rem"
                height={32}
                br={6}
              />
            ) : (
              <span className={cn("font-display text-2xl font-bold sm:text-3xl", card.tone)}>{card.value}</span>
            )}
          </div>
        ))}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-label={t("list.label")}
          className="flex min-w-0 flex-col gap-3">
          <Input
            input={{
              type: "search",
              placeholder: t("list.search"),
              "aria-label": t("list.search"),
              value: query,
              onChange: (e) => setQuery(e.target.value),
              withoutError: true,
              autoComplete: "off",
            }}
          />
          <Tabs
            items={SUBSCRIPTION_FILTERS.map((id) => ({
              id,
              label: subs.data ? `${t(`filters.${id}`)} ${counts[id]}` : t(`filters.${id}`),
            }))}
            activeTab={filter}
            onChange={setFilter}
            tabsClasses="scrollbar-none overflow-x-auto">
            {subs.isLoading ? (
              <div
                role="status"
                className="flex flex-col gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <SkeletonBone
                    key={i}
                    height={48}
                    br={8}
                  />
                ))}
              </div>
            ) : subs.isError ? (
              <div className="flex flex-col items-start gap-3 rounded-xl bg-card p-5 ring-1 ring-border">
                <p className="text-sm text-destructive">{errorMessage(subs.error)}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => subs.refetch()}>
                  {t("list.retry")}
                </Button>
              </div>
            ) : shown.length === 0 ? (
              <p className="rounded-xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-border">
                {t("list.empty")}
              </p>
            ) : (
              <ul className="flex flex-col rounded-xl bg-card ring-1 ring-border">
                {shown.map((row) => (
                  <li
                    key={row.uid}
                    className="border-b border-border/60 last:border-b-0">
                    {/* The user card (extend / cancel) lives in the Users section. */}
                    <Link
                      href={userHref(row)}
                      className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 hover:bg-secondary/40 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                      <span className="flex min-w-0 flex-[1_1_14rem] flex-col">
                        <span className="truncate font-semibold text-foreground">{row.email ?? row.uid}</span>
                        {row.source && <span className="truncate text-xs text-muted-foreground">{source(row)}</span>}
                      </span>
                      <span className="w-44 text-sm whitespace-nowrap text-muted-foreground">
                        {row.expiresAt === null
                          ? t("noEnd")
                          : row.state === "expired"
                            ? t("ended", { date: until(row) })
                            : t("until", { date: until(row) })}
                      </span>
                      <span className="w-28">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap",
                            STATE_CLASSES[row.state],
                          )}>
                          {t(`state.${row.state}`)}
                        </span>
                      </span>
                      <IconChevronRight
                        aria-hidden
                        className="ml-auto hidden size-4 shrink-0 text-muted-foreground sm:block"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tabs>
        </section>

        <GrantPremiumForm />
      </div>
    </div>
  );
}
