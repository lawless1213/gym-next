"use client";

import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { cn } from "@/lib/utils";
import { changeRatio, type AdminOverview } from "@/lib/admin/overview";

type Tone = "good" | "warn" | "bad" | "muted";

const toneClass: Record<Tone, string> = {
  good: "text-primary",
  warn: "text-amber-500",
  bad: "text-destructive",
  muted: "text-muted-foreground",
};

/** "loading" shows a skeleton, "error" a dash (the page shows the error once, above the cards). */
type State = "loading" | "error" | "ready";

const stateOf = (data: unknown, isError: boolean): State => (data ? "ready" : isError ? "error" : "loading");

function Value({ state, children }: { state: State; children: ReactNode }) {
  if (state === "error")
    return <span className="font-display text-2xl font-bold text-muted-foreground sm:text-3xl">—</span>;
  return state === "loading" ? (
    // Same line box as the number (text-2xl / sm:text-3xl), so the card doesn't change height when it loads.
    <span className="flex h-8 items-center sm:h-9">
      <SkeletonBone
        width="3.5rem"
        height={26}
        br={6}
      />
    </span>
  ) : (
    <span className="font-display text-2xl font-bold text-foreground tabular-nums sm:text-3xl">{children}</span>
  );
}

function Note({ state, tone, children, title }: { state: State; tone: Tone; children: ReactNode; title?: string }) {
  if (state === "error") return null;
  return state === "loading" ? (
    // One text-xs line; never wider than its column (the "active" card has two narrow ones).
    <span className="flex h-4 items-center">
      <SkeletonBone
        width="min(7rem, 100%)"
        height={12}
      />
    </span>
  ) : (
    <span
      title={title}
      className={cn("text-xs", toneClass[tone])}>
      {children}
    </span>
  );
}

const card = "flex min-w-0 flex-col gap-2 rounded-xl bg-card p-4 ring-1 ring-border";

/**
 * The top row: users, active in 7 days (opened the app / worked out), Premium, workouts and AI requests today.
 * Each part has its own loading state, since the numbers come from different sections' queries.
 */
export function OverviewKpis({
  overview,
  premium,
  ai,
  errors,
}: {
  overview: AdminOverview | undefined;
  premium: { active: number; expiring: number } | undefined;
  ai: { requests: number; failed: number } | undefined;
  /** Which source failed to load. */
  errors: { overview: boolean; premium: boolean; ai: boolean };
}) {
  const t = useTranslations("admin.overview.kpi");
  const format = useFormatter();
  const percent = (value: number, of: number) =>
    format.number(of > 0 ? Math.min(value / of, 1) : 0, { style: "percent", maximumFractionDigits: 0 });
  const signed = (ratio: number) =>
    `${ratio > 0 ? "+" : ""}${format.number(ratio, { style: "percent", maximumFractionDigits: 0 })}`;

  const change = overview ? changeRatio(overview.workouts.thisWeek, overview.workouts.lastWeek) : null;
  const o = overview;
  const os = stateOf(o, errors.overview);
  const ps = stateOf(premium, errors.premium);
  const as = stateOf(ai, errors.ai);

  return (
    <section
      aria-label={t("label")}
      className="flex flex-wrap gap-3">
      <div className={cn(card, "flex-[1_1_9.5rem]")}>
        <span className="text-xs text-muted-foreground sm:text-sm">{t("users")}</span>
        <Value state={os}>{o && format.number(o.users.total)}</Value>
        <Note
          state={os}
          tone={o?.users.newThisWeek ? "good" : "muted"}>
          {o && t("newThisWeek", { count: o.users.newThisWeek })}
        </Note>
      </div>

      <div className={cn(card, "flex-[1.4_1_14rem]")}>
        <span className="text-xs text-muted-foreground sm:text-sm">{t("active")}</span>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <Value state={os}>{o && format.number(o.active.signedIn)}</Value>
            <Note
              state={os}
              tone="muted"
              title={t("signedInHint")}>
              {o && t("signedIn", { percent: percent(o.active.signedIn, o.users.total) })}
            </Note>
          </div>
          <div className="flex min-w-0 flex-col gap-2 border-l border-border pl-3">
            <Value state={os}>{o && format.number(o.active.trained)}</Value>
            <Note
              state={os}
              tone="muted"
              title={t("trainedHint")}>
              {o && t("trained", { percent: percent(o.active.trained, o.active.signedIn) })}
            </Note>
          </div>
        </div>
      </div>

      <div className={cn(card, "flex-[1_1_9.5rem]")}>
        <span className="text-xs text-muted-foreground sm:text-sm">{t("premium")}</span>
        <Value state={ps}>{premium && format.number(premium.active)}</Value>
        <Note
          state={ps}
          tone={premium?.expiring ? "warn" : "muted"}>
          {premium && t("expiring", { count: premium.expiring })}
        </Note>
      </div>

      <div className={cn(card, "flex-[1_1_9.5rem]")}>
        <span className="text-xs text-muted-foreground sm:text-sm">{t("workouts")}</span>
        <Value state={os}>{o && format.number(o.workouts.thisWeek)}</Value>
        <Note
          state={os}
          tone={change === null ? "muted" : change >= 0 ? "good" : "warn"}>
          {o && (change === null ? t("workoutsNoPrev") : t("workoutsChange", { change: signed(change) }))}
        </Note>
      </div>

      <div className={cn(card, "flex-[1_1_9.5rem]")}>
        <span className="text-xs text-muted-foreground sm:text-sm">{t("aiToday")}</span>
        <Value state={as}>{ai && format.number(ai.requests)}</Value>
        <Note
          state={as}
          tone={ai?.failed ? "bad" : "muted"}>
          {ai && t("aiErrors", { count: ai.failed })}
        </Note>
      </div>
    </section>
  );
}
