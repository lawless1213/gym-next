"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { IconCarambolaFilled, IconChevronRight } from "@tabler/icons-react";
import { Select } from "@/components/shared/form/Select";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { ChartTooltip } from "@/components/shared/charts/ChartTooltip";
import { gridProps, quietAxis } from "@/components/shared/charts/chartStyles";
import { useAuth } from "@/hooks/useAuth";
import { useHistory } from "@/hooks/useServices/useHistory";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { E1RM_PERCENTS, e1rmSeries, exercisesWithE1rm, percentOf, recordE1rm } from "@/lib/domain/oneRepMax";
import { getLocalizedText, type Locale, type LocalizedText } from "@/types/common";
import type { RecordsMap } from "@/types";

const COLOR = "var(--chart-ok)";
const WEEKS = 12;

/**
 * Stats → Records: the estimated one-rep max of an exercise over the last 12 weeks (best set of each workout), its
 * change, and working weights from the best known estimate. Premium, like the rest of the detailed stats.
 */
export default function StrengthCard({ records }: { records: Partial<RecordsMap> }) {
  const t = useTranslations("stats.strength");
  const tMeasurement = useTranslations("components.measurement");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const { user } = useAuth();
  const { params } = useUserPreferences();
  const premium = params.subscribed.isActive;
  const unit = tMeasurement(params.weight);

  const { data: history = [], isLoading } = useHistory(premium ? user?.uid : undefined, { period: "90-days" });
  const exercises = useMemo(() => exercisesWithE1rm(history), [history]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = exercises.some((e) => e.id === picked) ? picked : (exercises[0]?.id ?? null);
  const series = useMemo(() => (selected ? e1rmSeries(history, selected) : []), [history, selected]);

  if (!premium) {
    return (
      <Link
        href="/settings?tab=subscribe"
        className="flex items-center gap-3 rounded-xl bg-card p-4 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none">
        <IconCarambolaFilled
          aria-hidden
          className="size-5 shrink-0 text-primary"
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold text-foreground">{t("title")}</span>
          <span className="text-sm text-muted-foreground">{t("locked")}</span>
        </span>
        <IconChevronRight
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground"
        />
      </Link>
    );
  }

  const name = (value: unknown) => getLocalizedText(value as LocalizedText, locale);
  const latest = series.at(-1)?.value ?? null;
  const change = series.length > 1 && latest !== null ? Math.round((latest - series[0].value) * 10) / 10 : null;
  const best = selected ? Math.max(recordE1rm(records[selected]) ?? 0, ...series.map((p) => p.value)) || null : null;
  const day = (at: number) => format.dateTime(new Date(at), { day: "numeric", month: "short" });
  const data = series.map((p) => ({ ...p, label: day(p.at) }));

  return (
    <section
      aria-labelledby="strength-title"
      className="flex flex-col gap-3 rounded-xl bg-card p-4">
      <h2
        id="strength-title"
        className="font-bold text-foreground">
        {t("title")}
      </h2>

      {isLoading ? (
        <SkeletonBone
          height={260}
          br={8}
        />
      ) : exercises.length === 0 || !selected ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("empty", { weeks: WEEKS })}</p>
      ) : (
        <>
          <Select
            input={{
              label: t("exercise"),
              searchable: exercises.length > 8,
              value: selected,
              onChange: (value) => setPicked(value),
              options: exercises.map((e) => ({ value: e.id, label: name(e.name) })),
            }}
          />
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-extrabold text-foreground tabular-nums">
              {latest === null ? "—" : t("value", { value: latest, unit })}
            </span>
            {change !== null && (
              <span className={change >= 0 ? "text-sm font-semibold text-primary" : "text-sm text-muted-foreground"}>
                {t("change", { change: `${change > 0 ? "+" : ""}${change}`, unit, weeks: WEEKS })}
              </span>
            )}
          </div>

          {data.length > 1 ? (
            <div
              aria-hidden
              className="h-36 w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%">
                <LineChart
                  data={data}
                  margin={{ top: 6, right: 6, bottom: 0, left: -12 }}
                  accessibilityLayer={false}>
                  <CartesianGrid {...gridProps} />
                  <XAxis
                    dataKey="label"
                    {...quietAxis}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    {...quietAxis}
                    width={36}
                    domain={["dataMin - 2", "dataMax + 2"]}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--border)" }}
                    content={({ active, payload }) => {
                      const p = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
                      if (!p) return null;
                      return (
                        <ChartTooltip
                          title={p.label}
                          rows={[{ label: t("e1rm"), value: `${p.value} ${unit}`, color: COLOR }]}
                        />
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke={COLOR}
                    strokeWidth={2}
                    dot={{ r: 4, fill: COLOR, stroke: "var(--card)", strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: COLOR, stroke: "var(--card)", strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("onePoint")}</p>
          )}
          {/* The same points as text, for screen readers. */}
          <ul className="sr-only">
            {data.map((p) => (
              <li key={p.at}>{`${p.label}: ${p.value} ${unit}`}</li>
            ))}
          </ul>

          {best !== null && (
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground">{t("working", { value: best, unit })}</span>
              <ul className="grid grid-cols-4 gap-1.5">
                {E1RM_PERCENTS.map((pct) => (
                  <li
                    key={pct}
                    className="rounded-lg bg-secondary py-1.5 text-center text-xs">
                    <span className="text-muted-foreground">{pct}%</span>{" "}
                    <span className="font-bold text-foreground tabular-nums">{percentOf(best, pct)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">{t("note")}</p>
        </>
      )}
    </section>
  );
}
