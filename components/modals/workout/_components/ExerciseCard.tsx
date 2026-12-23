"use client";

import { useState } from "react";
import { WorkoutExercise, WorkoutSet, PersonalRecord } from "@/types";
import { cn } from "@/lib/utils";
import { IconBarbell, IconChevronDown, IconChevronUp, IconMinus, IconPlus } from "@tabler/icons-react";
import { SetInput } from "./SetInput";
import { RecordSummary } from "./RecordSummary";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { getLocalizedText, type Locale } from "@/types/common";
import { parseMuscleGroups } from "@/lib/domain/muscleGroups";

interface ExerciseCardProps {
  workoutExercise: WorkoutExercise;
  record?: PersonalRecord;
  onUpdateSet: (id: number, updates: Partial<WorkoutSet>) => void;
  /** A set was checked off (starts the rest timer). */
  onSetComplete?: (index: number) => void;
  onAddSet: () => void;
  onRemoveSet: () => void;
}

export function ExerciseCard({
  workoutExercise,
  record,
  onUpdateSet,
  onSetComplete,
  onAddSet,
  onRemoveSet,
}: ExerciseCardProps) {
  const t = useTranslations("workout.modal.exercise");
  const tGroups = useTranslations("components.muscleGroups");
  const locale = useLocale() as Locale;
  const [expanded, setExpanded] = useState(true);
  const { name, muscleGroup, sets } = workoutExercise;
  const displayName = getLocalizedText(name, locale);

  const completedSets = sets.filter((s) => s.completed).length;
  const totalSets = sets.length;
  const progress = totalSets > 0 ? (completedSets / totalSets) * 100 : 0;

  return (
    <div className="overflow-hidden rounded-2xl bg-card p-0.5">
      <div
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 text-left">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-secondary">
          {workoutExercise.imageUrl ? (
            <img
              src={workoutExercise.imageUrl}
              alt="Preview"
              className="h-full w-full object-contain"
            />
          ) : (
            <IconBarbell className="h-6 w-6 text-muted-foreground" />
          )}
        </div>

        <div className="flex-1">
          <h3 className="font-semibold text-foreground">{displayName}</h3>
          <p className="text-sm text-muted-foreground">
            {parseMuscleGroups(muscleGroup)
              .map((group) => tGroups(group))
              .join(", ")}
          </p>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold",
              completedSets === totalSets ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground",
            )}>
            {completedSets}/{totalSets}
          </span>
          {expanded ? (
            <IconChevronUp className="h-5 w-5 text-muted-foreground" />
          ) : (
            <IconChevronDown className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 flex flex-col gap-2">
          {record && (
            <>
              <RecordSummary record={record} />
              <div className="my-2 border border-b border-dashed border-muted-foreground/40"></div>
            </>
          )}

          {sets.map((set, index) => (
            <SetInput
              key={index}
              set={set}
              setNumber={index + 1}
              onUpdate={(updates) => onUpdateSet(index, updates)}
              onComplete={() => {
                onUpdateSet(index, { completed: true });
                onSetComplete?.(index);
              }}
            />
          ))}

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onRemoveSet}
              className="flex-1 hover:border-red-500 hover:text-red-500">
              <IconMinus className="h-4 w-4" />
              {t("removeSet")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onAddSet}
              className="flex-1 hover:border-primary hover:text-primary">
              <IconPlus className="h-4 w-4" />
              {t("addSet")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
