import { IconClock, IconBarbell } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { WorkoutSession as WorkoutSessionType } from "@/types";
import { getLocalizedText, type Locale } from "@/types/common";
import { useLocale, useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import MuscleSchema from "@/components/widgets/MuscleSchema";
import { muscleLevelColor } from "@/components/widgets/MuscleSchema/levelColor";
import { muscleLevel, muscleLevels, setsByMuscle, topMuscles } from "@/lib/domain/trainedMuscles";

export default function WorkoutSessionCard(workout: WorkoutSessionType) {
  const { params } = useUserPreferences();

  const tMonth = useTranslations("components.month");
  const tMeasurement = useTranslations("components.measurement");
  const tGroups = useTranslations("components.muscleGroups");
  const tMuscles = useTranslations("history.muscles");
  const locale = useLocale() as Locale;
  const [isOpen, setIsOpen] = useState(false);

  const startedAt = workout.startedAt as unknown;
  const seconds =
    typeof startedAt === "object" && startedAt !== null && "seconds" in startedAt
      ? (startedAt as { seconds: number }).seconds
      : undefined;
  const date = seconds ? new Date(seconds * 1000) : new Date(startedAt as string | number | Date);
  const volume = workout.volume ?? 0;
  const muscleSets = useMemo(() => setsByMuscle([workout]), [workout]);
  const trained = topMuscles(muscleSets, 6);

  return (
    <div
      onClick={() => setIsOpen((prev) => !prev)}
      aria-expanded={isOpen}
      className="w-full cursor-pointer rounded-xl bg-card text-left transition-colors hover:bg-secondary">
      <div className="flex w-full items-center gap-4 p-4">
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-secondary">
          <span className="text-xs font-medium text-muted-foreground">
            {tMonth(`short.${String(date.getMonth() + 1)}`)}
          </span>
          <span className="text-lg font-bold text-foreground">{date.getDate()}</span>
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground">{workout.name}</h3>
          </div>
          <div className="mt-1 flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <IconClock className="h-3.5 w-3.5" />
              {Math.round((workout.duration ?? 0) / 60)}m
            </span>
            <span className="flex items-center gap-1">
              <IconBarbell className="h-3.5 w-3.5" />
              {workout.exercises.length}
            </span>
          </div>
        </div>

        <div className="text-right">
          <p className="font-semibold text-foreground">{volume >= 1000 ? `${(volume / 1000).toFixed(1)}K` : volume}</p>
          <p className="text-xs text-muted-foreground">{tMeasurement(params.weight)}</p>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            className="flex flex-col overflow-hidden border-t border-dashed border-muted-foreground/20 px-4"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}>
            {trained.length > 0 && (
              <div className="flex items-center gap-3 border-b border-dashed border-muted-foreground/20 py-3">
                <div className="w-28 shrink-0">
                  <MuscleSchema
                    clickable={false}
                    size="sm"
                    levels={muscleLevels(muscleSets, "workout")}
                    className="max-h-[150px]"
                  />
                </div>
                <ul
                  aria-label={tMuscles("title")}
                  className="flex flex-wrap gap-1.5">
                  {trained.map(({ group, sets: n }) => {
                    const level = muscleLevel(n, "workout");
                    return (
                      <li
                        key={group}
                        className="flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs text-foreground">
                        <span
                          aria-hidden
                          className="size-2 rounded-xs"
                          style={{ background: level ? muscleLevelColor(level) : undefined }}
                        />
                        {tGroups(group)} · {n}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {workout.exercises.map((exercise, exerciseIndex) => (
              <div
                key={`${exercise.id}-${exerciseIndex}`}
                className="flex flex-wrap items-center justify-between gap-2 py-2">
                <p className="shrink-0 text-sm font-medium">{getLocalizedText(exercise.name, locale)}</p>
                <div className="flex flex-wrap gap-2">
                  {exercise.sets.map((set, setIndex) => (
                    <div
                      key={`${exercise.id}-${setIndex}`}
                      className={`rounded-xl bg-secondary px-4 py-1 ${set.completed ? "border border-primary" : ""}`}>
                      <span className="text-xs text-foreground">
                        {set.reps}x{set.weight}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
