"use client";

import { useCallback, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { epley, recordE1rm } from "@/lib/domain/oneRepMax";
import { getLocalizedText, type Locale, type LocalizedText } from "@/types/common";
import type { RecordsMap } from "@/types";

type ExerciseLike = {
  id: string;
  name: LocalizedText;
  isQuick?: boolean;
  sets: { weight: number; reps: number }[];
};

/**
 * Returns a callback for "set checked off": when the set's 1RM estimate beats the best known one for the exercise
 * (and anything already announced in this workout), shows a "new 1RM record" toast. Exercises without a record yet
 * are skipped, so a first workout doesn't announce every set.
 */
export function useE1rmRecordToast(records: Partial<RecordsMap>) {
  const t = useTranslations("workout.e1rmRecord");
  const tMeasurement = useTranslations("components.measurement");
  const locale = useLocale() as Locale;
  const { params } = useUserPreferences();
  const announced = useRef<Record<string, number>>({});

  return useCallback(
    (exercise: ExerciseLike, setIndex: number) => {
      const set = exercise.sets[setIndex];
      if (!set || exercise.isQuick) return;
      const value = epley(set.weight, set.reps);
      const known = recordE1rm(records[exercise.id]);
      if (value === null || known === null) return;
      if (value <= Math.max(known, announced.current[exercise.id] ?? 0)) return;
      announced.current[exercise.id] = value;
      toast.success(t("title"), {
        description: t("text", {
          exercise: getLocalizedText(exercise.name, locale),
          weight: set.weight,
          reps: set.reps,
          value,
          unit: tMeasurement(params.weight),
          gain: Math.round((value - known) * 10) / 10,
        }),
      });
    },
    [records, t, tMeasurement, locale, params.weight],
  );
}
