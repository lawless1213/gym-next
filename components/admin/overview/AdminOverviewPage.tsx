"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { IconChevronRight, IconSearch } from "@tabler/icons-react";
import { Button } from "@/components/shared/Button";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { cn } from "@/lib/utils";
import { useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { useAdminOverview } from "@/hooks/admin/useAdminOverview";
import { useAdminSubscriptions } from "@/hooks/admin/useAdminSubscriptions";
import { useAdminAiLimits, useAdminAiStats } from "@/hooks/admin/useAdminAi";
import { useAdminCatalog } from "@/hooks/admin/useAdminCatalog";
import { summarize } from "@/lib/admin/ai";
import { subscriptionStats } from "@/lib/admin/subscriptions";
import { ENDS_SOON_MS } from "@/lib/admin/users";
import { OVERVIEW_DAYS, type OverviewRecentUser } from "@/lib/admin/overview";
import { OverviewKpis } from "./OverviewKpis";
import { DailyBarChart } from "./DailyBarChart";

const panel = "flex min-w-0 flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border";

const userHref = (u: { uid: string; email: string | null }) =>
  `/admin/users?${new URLSearchParams({ q: u.email ?? u.uid, uid: u.uid }).toString()}`;

type Alert = { id: string; title: string; text: string; href: string; tone: "bad" | "warn" };

/**
 * Admin "Overview" (roadmap 5.3): key numbers for the last 7 days, signups and workouts for 14 days, AI today, the
 * newest users and what needs attention. Users and activity come from getOverview; Premium, AI and the catalog reuse
 * their sections' queries (cached, so opening those pages afterwards costs nothing).
 */
export function AdminOverviewPage() {
  const t = useTranslations("admin.overview");
  const tNav = useTranslations("admin.nav");
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const [now] = useState(() => Date.now());

  const overview = useAdminOverview();
  const subscriptions = useAdminSubscriptions();
  const aiStats = useAdminAiStats();
  const { limits } = useAdminAiLimits();
  const catalog = useAdminCatalog();

  const rows = subscriptions.data?.rows;
  const premium = useMemo(() => (rows ? subscriptionStats(rows, now) : undefined), [rows, now]);
  const endingSoon = useMemo(
    () =>
      (rows ?? []).filter((r) => r.state !== "expired" && r.expiresAt !== null && r.expiresAt - now <= ENDS_SOON_MS),
    [rows, now],
  );
  const aiDay = aiStats.data?.days.at(-1);
  const aiToday = useMemo(() => (aiDay ? summarize([aiDay]) : undefined), [aiDay]);
  const needsFix = useMemo(() => catalog.data?.filter((item) => item.issues.length > 0).length, [catalog.data]);

  const alerts: Alert[] = [];
  if (aiToday?.failed)
    alerts.push({
      id: "ai",
      title: t("attention.aiFailed", { count: aiToday.failed }),
      text: t("attention.aiFailedText"),
      href: "/admin/ai",
      tone: "bad",
    });
  if (endingSoon.length)
    alerts.push({
      id: "subscriptions",
      title: t("attention.expiring", { count: endingSoon.length }),
      text: endingSoon.map((r) => r.email ?? r.uid).join(", "),
      href: "/admin/subscriptions",
      tone: "warn",
    });
  if (needsFix)
    alerts.push({
      id: "catalog",
      title: t("attention.catalog", { count: needsFix }),
      text: t("attention.catalogText"),
      href: "/admin/catalog",
      tone: "warn",
    });
  const alertsLoading = subscriptions.isLoading || aiStats.isLoading || catalog.isLoading;
  const alertsPartial = subscriptions.isError || aiStats.isError || catalog.isError;

  const days = overview.data?.days ?? [];
  const aiRows = aiDay && [
    { label: t("ai.free"), value: format.number(aiDay.byPlan.free) },
    { label: t("ai.premium"), value: format.number(aiDay.byPlan.premium) },
    {
      label: t("ai.limited"),
      value: t("ai.limitedValue", { count: aiDay.limited }),
      tone: aiDay.limited ? "text-amber-500" : undefined,
    },
    {
      label: t("ai.failed"),
      value: format.number(aiDay.failed),
      tone: aiDay.failed ? "text-destructive" : undefined,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {tNav("overview")}
          </h1>
          <p className="max-w-[70ch] text-sm text-muted-foreground sm:text-base">{t("description")}</p>
        </div>
        <Link
          href="/admin/users"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none">
          <IconSearch
            aria-hidden
            className="size-4"
          />
          {t("findUser")}
        </Link>
      </header>

      {overview.isError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-4 ring-1 ring-border">
          <p className="text-sm text-destructive">{errorMessage(overview.error)}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => overview.refetch()}>
            {t("retry")}
          </Button>
        </div>
      )}

      <OverviewKpis
        overview={overview.data}
        premium={premium}
        ai={aiToday}
        errors={{ overview: overview.isError, premium: subscriptions.isError, ai: aiStats.isError }}
      />

      {/* Middle row: both cards stretch to the taller one. The bottom row may differ. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section
          aria-labelledby="overview-charts-title"
          className={panel}>
          <h2
            id="overview-charts-title"
            className="text-base font-bold text-foreground">
            {t("charts.title", { days: OVERVIEW_DAYS })}
          </h2>
          {overview.isError ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("unavailable")}</p>
          ) : !overview.data ? (
            <div className="grid gap-6 sm:grid-cols-2">
              <SkeletonBone
                height={170}
                br={8}
              />
              <SkeletonBone
                height={170}
                br={8}
              />
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <DailyBarChart
                title={t("charts.signups")}
                days={days.map((d) => ({ day: d.day, value: d.signups }))}
              />
              <DailyBarChart
                title={t("charts.workouts")}
                days={days.map((d) => ({ day: d.day, value: d.workouts }))}
              />
            </div>
          )}
          <p className="mt-auto text-xs text-muted-foreground">{t("charts.note")}</p>
        </section>

        <section
          aria-labelledby="overview-ai-title"
          className={panel}>
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="overview-ai-title"
              className="text-base font-bold text-foreground">
              {t("ai.title")}
            </h2>
            <Link
              href="/admin/ai"
              className="text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
              {t("ai.more")}
            </Link>
          </div>
          {aiStats.isError ? (
            <p className="text-sm text-destructive">{errorMessage(aiStats.error)}</p>
          ) : !aiRows ? (
            <SkeletonBone
              height={160}
              br={8}
            />
          ) : (
            <dl className="flex flex-col">
              {aiRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-3 border-b border-border/60 py-2.5 text-sm last:border-b-0">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className={cn("font-bold tabular-nums", row.tone ?? "text-foreground")}>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-auto text-xs text-muted-foreground">
            {t("ai.limits", { freeTries: limits.freeTries, premiumDaily: limits.premiumDaily })}
          </p>
        </section>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section
          aria-labelledby="overview-recent-title"
          className={panel}>
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="overview-recent-title"
              className="text-base font-bold text-foreground">
              {t("recent.title")}
            </h2>
            <Link
              href="/admin/users"
              className="text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
              {t("recent.all")}
            </Link>
          </div>
          {overview.isError ? (
            <p className="py-6 text-sm text-muted-foreground">{t("unavailable")}</p>
          ) : !overview.data ? (
            <SkeletonBone
              height={220}
              br={8}
            />
          ) : overview.data.recentUsers.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">{t("recent.empty")}</p>
          ) : (
            <RecentUsers users={overview.data.recentUsers} />
          )}
        </section>

        <section
          aria-labelledby="overview-attention-title"
          className={panel}>
          <h2
            id="overview-attention-title"
            className="text-base font-bold text-foreground">
            {t("attention.title")}
          </h2>
          {alertsLoading ? (
            <SkeletonBone
              height={120}
              br={8}
            />
          ) : (
            <>
              {alerts.length === 0 && !alertsPartial && (
                <p className="py-2 text-sm text-muted-foreground">{t("attention.allGood")}</p>
              )}
              {alerts.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {alerts.map((alert) => (
                    <li key={alert.id}>
                      <Link
                        href={alert.href}
                        className="flex gap-3 rounded-lg bg-secondary/40 p-3 hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                        <span
                          aria-hidden
                          className={cn(
                            "mt-1.5 size-2 shrink-0 rounded-full",
                            alert.tone === "bad" ? "bg-destructive" : "bg-amber-500",
                          )}
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-sm font-semibold text-foreground">{alert.title}</span>
                          <span className="text-xs break-words text-muted-foreground">{alert.text}</span>
                        </span>
                        <IconChevronRight
                          aria-hidden
                          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {alertsPartial && <p className="text-xs text-muted-foreground">{t("attention.partial")}</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function RecentUsers({ users }: { users: OverviewRecentUser[] }) {
  const t = useTranslations("admin.overview.recent");
  const format = useFormatter();
  const date = (ms: number | null) =>
    ms === null
      ? "—"
      : format.dateTime(new Date(ms), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] table-fixed text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th
              scope="col"
              className="h-9 w-[46%] border-b border-border font-semibold">
              {t("user")}
            </th>
            <th
              scope="col"
              className="w-[24%] border-b border-border font-semibold">
              {t("registered")}
            </th>
            <th
              scope="col"
              className="border-b border-border font-semibold">
              {t("plan")}
            </th>
            <th
              scope="col"
              className="border-b border-border text-right font-semibold">
              {t("workouts")}
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr
              key={u.uid}
              className="[&:last-child>*]:border-b-0">
              <th
                scope="row"
                className="h-11 border-b border-border/60 pr-3 font-semibold">
                <Link
                  href={userHref(u)}
                  className="block truncate text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                  {u.email ?? u.uid}
                </Link>
              </th>
              <td className="border-b border-border/60 text-muted-foreground tabular-nums">{date(u.createdAt)}</td>
              <td className="border-b border-border/60">
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs",
                    u.premium ? "bg-primary font-bold text-primary-foreground" : "bg-secondary text-muted-foreground",
                  )}>
                  {u.premium ? t("premium") : t("free")}
                </span>
              </td>
              <td className="border-b border-border/60 text-right text-muted-foreground tabular-nums">{u.workouts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
