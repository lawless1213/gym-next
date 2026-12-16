"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Tabs } from "@/components/shared/Tabs";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import MuscleSchema from "@/components/widgets/MuscleSchema";
import { muscleLevelColor } from "@/components/widgets/MuscleSchema/levelColor";
import { useAuth } from "@/hooks/useAuth";
import { useHistory } from "@/hooks/useServices/useHistory";
import {
  LEVEL_THRESHOLDS,
  muscleLevel,
  muscleLevels,
  setsByMuscle,
  topMuscles,
  untrainedRegions,
} from "@/lib/domain/trainedMuscles";
import type { WorkoutSession } from "@/types";

type Range = "week" | "month";
const RANGES: Range[] = ["week", "month"];
const TOP = 4;
const NONE: WorkoutSession[] = [];

/**
 * History page: which muscles the last 7 / 30 days worked, as a heat map on the body schema (by completed sets),
 * the most trained groups and the body regions left out. The 30 days are loaded only when that tab is opened.
 */
export default function TrainedMuscles({
  weekHistory,
  weekLoading,
}: {
  weekHistory: WorkoutSession[];
  weekLoading: boolean;
}) {
  const t = useTranslations("history.muscles");
  const tGroups = useTranslations("components.muscleGroups");
  const { user } = useAuth();
  const [range, setRange] = useState<Range>("week");
  const month = useHistory(range === "month" ? user?.uid : undefined, { period: "30-days" });

  const monthData = month.data;
  const workouts = useMemo(
    () => (range === "week" ? weekHistory : (monthData ?? NONE)),
    [range, weekHistory, monthData],
  );
  const loading = range === "week" ? weekLoading : month.isLoading;
  const sets = useMemo(() => setsByMuscle(workouts), [workouts]);
  const top = topMuscles(sets, TOP);
  const untrained = untrainedRegions(sets);
  const [light, medium, heavy] = LEVEL_THRESHOLDS[range];
  const legend = [
    { level: 1 as const, label: `${light}–${medium - 1}` },
    { level: 2 as const, label: `${medium}–${heavy - 1}` },
    { level: 3 as const, label: t("legendHeavy", { from: heavy }) },
  ];

  return (
    <section
      aria-labelledby="trained-muscles-title"
      className="flex flex-col gap-3 rounded-xl bg-card p-4">
      <h2
        id="trained-muscles-title"
        className="font-bold text-foreground">
        {t("title")}
      </h2>
      <Tabs
        items={RANGES.map((r) => ({ id: r, label: t(`ranges.${r}`) }))}
        activeTab={range}
        onChange={setRange}
        tabsClasses="self-start">
        {loading ? (
          <SkeletonBone
            height={320}
            br={8}
          />
        ) : workouts.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <MuscleSchema
              clickable={false}
              size="sm"
              levels={muscleLevels(sets, range)}
              className="max-h-[260px]"
            />
            <ul
              aria-label={t("legend")}
              className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {legend.map((item) => (
                <li
                  key={item.level}
                  className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="size-3 rounded-sm ring-1 ring-border"
                    style={{ background: muscleLevelColor(item.level) }}
                  />
                  {item.label}
                </li>
              ))}
            </ul>
            <ul className="flex flex-col">
              {top.map(({ group, sets: n }) => {
                const level = muscleLevel(n, range);
                return (
                  <li
                    key={group}
                    className="flex items-center gap-2.5 border-t border-border py-2 text-sm">
                    <span
                      aria-hidden
                      className="size-2.5 rounded-sm"
                      style={{ background: level ? muscleLevelColor(level) : undefined }}
                    />
                    <span className="flex-1 text-foreground">{tGroups(group)}</span>
                    <span className="text-muted-foreground tabular-nums">{t("sets", { count: n })}</span>
                  </li>
                );
              })}
            </ul>
            {untrained.length > 0 && (
              <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-muted-foreground">
                {t(`untrained.${range}`, { regions: untrained.map((r) => t(`regions.${r}`)).join(", ") })}
              </p>
            )}
          </div>
        )}
      </Tabs>
    </section>
  );
}
