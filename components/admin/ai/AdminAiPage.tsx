"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { IconChevronRight } from "@tabler/icons-react";
import { Tabs } from "@/components/shared/Tabs";
import { Button } from "@/components/shared/Button";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { cn } from "@/lib/utils";
import { useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { useAdminAiStats } from "@/hooks/admin/useAdminAi";
import { AI_RANGES, summarize, totalsByType, type AiRange, type AiTopUser } from "@/lib/admin/ai";
import { AiRequestsChart } from "./AiRequestsChart";
import { AiLimitsForm } from "./AiLimitsForm";

const TYPE_DAYS = 7;

/** Admin "AI and limits" (roadmap 5.4): requests per day, today's numbers, per-type totals and the most active users. */
export function AdminAiPage() {
  const t = useTranslations("admin.ai");
  const tNav = useTranslations("admin.nav");
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const stats = useAdminAiStats();
  const [range, setRange] = useState<AiRange>(14);

  const days = useMemo(() => stats.data?.days ?? [], [stats.data]);
  const shown = days.slice(-range);
  const today = useMemo(() => summarize(days.slice(-1)), [days]);
  const byType = useMemo(() => totalsByType(days.slice(-TYPE_DAYS)), [days]);
  const hasAny = days.some((d) => d.ok + d.failed + d.limited > 0);

  const seconds = (ms: number | null) =>
    ms === null ? "—" : t("seconds", { value: format.number(ms / 1000, { maximumFractionDigits: 1 }) });
  const percent = (rate: number | null) =>
    rate === null ? "—" : format.number(rate, { style: "percent", maximumFractionDigits: 1 });
  const usage = (u: AiTopUser) =>
    u.premium
      ? t("top.premiumUsage", { used: u.used, limit: u.limit })
      : t("top.freeUsage", { left: u.used, total: u.limit });
  const userHref = (u: AiTopUser) =>
    `/admin/users?${new URLSearchParams({ q: u.email ?? u.uid, uid: u.uid }).toString()}`;

  const cards = [
    { label: t("today.requests"), value: format.number(today.requests) },
    { label: t("today.errorRate"), value: percent(today.errorRate), warn: (today.errorRate ?? 0) > 0.1 },
    { label: t("today.limited"), value: format.number(today.limited) },
    { label: t("today.avg"), value: seconds(today.avgMs) },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{tNav("ai")}</h1>
        <p className="max-w-[70ch] text-sm text-muted-foreground sm:text-base">{t("description")}</p>
      </header>

      {stats.isError ? (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-card p-5 ring-1 ring-border">
          <p className="text-sm text-destructive">{errorMessage(stats.error)}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => stats.refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : (
        <>
          <section
            aria-label={t("today.label")}
            className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cards.map((card) => (
              <div
                key={card.label}
                className="flex flex-col gap-1 rounded-xl bg-card p-4 ring-1 ring-border">
                <span className="text-xs text-muted-foreground sm:text-sm">{card.label}</span>
                {stats.isLoading ? (
                  <SkeletonBone
                    width="4rem"
                    height={32}
                    br={6}
                  />
                ) : (
                  <span
                    className={cn(
                      "font-display text-2xl font-bold tabular-nums sm:text-3xl",
                      card.warn ? "text-amber-500" : "text-foreground",
                    )}>
                    {card.value}
                  </span>
                )}
              </div>
            ))}
          </section>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section
              aria-labelledby="ai-chart-title"
              className="flex min-w-0 flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="ai-chart-title"
                  className="text-base font-bold text-foreground">
                  {t("chart.title", { days: range })}
                </h2>
              </div>
              <Tabs
                items={AI_RANGES.map((r) => ({ id: String(r), label: t("chart.range", { days: r }) }))}
                activeTab={String(range)}
                onChange={(id) => setRange(Number(id) as AiRange)}
                tabsClasses="self-start">
                {stats.isLoading ? (
                  <SkeletonBone
                    height={240}
                    br={8}
                  />
                ) : hasAny ? (
                  <AiRequestsChart days={shown} />
                ) : (
                  <p className="py-10 text-center text-sm text-muted-foreground">{t("chart.empty")}</p>
                )}
              </Tabs>
            </section>
            <AiLimitsForm />
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <section
              aria-labelledby="ai-types-title"
              className="flex min-w-0 flex-col gap-2 rounded-xl bg-card p-4 ring-1 ring-border">
              <h2
                id="ai-types-title"
                className="text-base font-bold text-foreground">
                {t("types.title", { days: TYPE_DAYS })}
              </h2>
              {stats.isLoading ? (
                <SkeletonBone
                  height={180}
                  br={8}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] table-fixed text-left text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th
                          scope="col"
                          className="h-9 w-[34%] border-b border-border font-semibold">
                          {t("types.type")}
                        </th>
                        <th
                          scope="col"
                          className="border-b border-border font-semibold">
                          {t("types.requests")}
                        </th>
                        <th
                          scope="col"
                          className="border-b border-border font-semibold">
                          {t("types.failed")}
                        </th>
                        <th
                          scope="col"
                          className="border-b border-border font-semibold">
                          {t("types.limited")}
                        </th>
                        <th
                          scope="col"
                          className="border-b border-border font-semibold">
                          {t("types.avg")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {byType.map((row) => (
                        <tr
                          key={row.type}
                          className="[&:last-child>*]:border-b-0">
                          <th
                            scope="row"
                            className="h-11 border-b border-border/60 font-semibold text-foreground">
                            {t(`types.names.${row.type}`)}
                          </th>
                          <td className="border-b border-border/60 text-muted-foreground">{row.requests}</td>
                          <td
                            className={cn(
                              "border-b border-border/60",
                              row.failed ? "text-destructive" : "text-muted-foreground",
                            )}>
                            {row.failed}
                          </td>
                          <td className="border-b border-border/60 text-muted-foreground">{row.limited}</td>
                          <td className="border-b border-border/60 text-muted-foreground">{seconds(row.avgMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section
              aria-labelledby="ai-top-title"
              className="flex min-w-0 flex-col gap-2 rounded-xl bg-card p-4 ring-1 ring-border">
              <h2
                id="ai-top-title"
                className="text-base font-bold text-foreground">
                {t("top.title")}
              </h2>
              {stats.isLoading ? (
                <SkeletonBone
                  height={180}
                  br={8}
                />
              ) : (stats.data?.topUsers.length ?? 0) === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">{t("top.empty")}</p>
              ) : (
                <ul className="flex flex-col">
                  {stats.data?.topUsers.map((u) => (
                    <li
                      key={u.uid}
                      className="border-b border-border/60 last:border-b-0">
                      <Link
                        href={userHref(u)}
                        className="flex min-h-12 items-center gap-3 py-2 hover:bg-secondary/40 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-semibold text-foreground">{u.email ?? u.uid}</span>
                          <span className={cn("text-xs", u.atLimit ? "text-amber-500" : "text-muted-foreground")}>
                            {[u.premium ? t("top.premium") : t("top.free"), usage(u)].join(" · ")}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                          {t("top.requests", { count: u.requests })}
                        </span>
                        <IconChevronRight
                          aria-hidden
                          className="hidden size-4 shrink-0 text-muted-foreground sm:block"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
