"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconHourglassHigh } from "@tabler/icons-react";
import { Button } from "@/components/shared/Button";
import { getLocalizedText, type Locale, type LocalizedText } from "@/types/common";
import { nextOpenSet, restSecondsFor } from "@/lib/domain/restTimer";
import type { RestTimer } from "@/hooks/workout/useRestTimer";
import { RestTimerPanel } from "./RestTimerPanel";
import { RestTimerSheet, useRestDuration } from "./RestTimerSheet";

type Exercise = { id: string; name: LocalizedText; sets: { completed: boolean }[] };

/**
 * Rest timer of a workout, shown above the "Finish" button: a "Rest 2:00" button while no rest runs (starts one by
 * hand), the countdown panel while it runs, and the settings sheet (from the panel).
 */
export function WorkoutRest({ timer, exercises }: { timer: RestTimer; exercises: Exercise[] }) {
  const t = useTranslations("workout.rest");
  const locale = useLocale() as Locale;
  const duration = useRestDuration();
  const [sheetOpen, setSheetOpen] = useState(false);
  // The first open set: what a manually started rest leads to, and whose exercise the sheet offers when idle.
  const firstOpen = nextOpenSet(exercises, { exerciseId: "", setIndex: -1 });
  const exerciseId = timer.run?.exerciseId ?? firstOpen?.exerciseId;
  const exercise = exercises.find((e) => e.id === exerciseId);

  return (
    <>
      {timer.phase === "idle" && firstOpen && (
        <Button
          type="button"
          variant="outline"
          className="mb-3 w-full text-foreground"
          onClick={() => timer.startFor(firstOpen.exerciseId, firstOpen)}>
          <IconHourglassHigh
            aria-hidden
            className="size-4"
          />
          {t("start", { time: duration(restSecondsFor(timer.settings, firstOpen.exerciseId)) })}
        </Button>
      )}
      <RestTimerPanel
        timer={timer}
        exercises={exercises}
        onOpenSettings={() => setSheetOpen(true)}
      />
      <RestTimerSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        settings={timer.settings}
        onChange={timer.saveSettings}
        exercise={exercise ? { id: exercise.id, name: getLocalizedText(exercise.name, locale) } : null}
      />
    </>
  );
}
