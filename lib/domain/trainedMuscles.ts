// Trained muscles (roadmap 4.8): completed sets per muscle group over some workouts, and how strongly to colour each
// group on the body schema. Pure, no Firebase: used by the history page and covered by unit tests.
import { parseMuscleGroups } from "@/lib/domain/muscleGroups";
import type { MuscleGroup } from "@/types/common";

export type MuscleSets = Partial<Record<MuscleGroup, number>>;
/** 0 = not trained, 1…3 = light → heavy. */
export type MuscleLevel = 0 | 1 | 2 | 3;
export type MusclePeriod = "workout" | "week" | "month";

type WorkoutLike = { exercises: { muscleGroup?: string | null; sets: { completed: boolean }[] }[] };

/** Completed sets per group. An exercise that works several groups counts its sets for each of them. */
export function setsByMuscle(workouts: WorkoutLike[]): MuscleSets {
  const result: MuscleSets = {};
  for (const workout of workouts) {
    for (const exercise of workout.exercises ?? []) {
      const done = (exercise.sets ?? []).filter((s) => s.completed).length;
      if (!done) continue;
      for (const group of parseMuscleGroups(exercise.muscleGroup)) result[group] = (result[group] ?? 0) + done;
    }
  }
  return result;
}

/** Lower bounds (sets) of levels 1, 2, 3. A month has about four times a week's sets. */
export const LEVEL_THRESHOLDS: Record<MusclePeriod, readonly [number, number, number]> = {
  workout: [1, 4, 9],
  week: [1, 4, 9],
  month: [1, 9, 21],
};

export function muscleLevel(sets: number, period: MusclePeriod): MuscleLevel {
  const [light, medium, heavy] = LEVEL_THRESHOLDS[period];
  return sets >= heavy ? 3 : sets >= medium ? 2 : sets >= light ? 1 : 0;
}

export function muscleLevels(sets: MuscleSets, period: MusclePeriod): Partial<Record<MuscleGroup, MuscleLevel>> {
  return Object.fromEntries(Object.entries(sets).map(([group, n]) => [group, muscleLevel(n ?? 0, period)])) as Partial<
    Record<MuscleGroup, MuscleLevel>
  >;
}

/** Most trained first (ties in schema order). */
export function topMuscles(sets: MuscleSets, limit: number): { group: MuscleGroup; sets: number }[] {
  return (Object.entries(sets) as [MuscleGroup, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([group, n]) => ({ group, sets: n }));
}

/** Body regions for the "not trained" hint: a region counts as trained if any of its groups got a set. */
export const BODY_REGIONS = {
  chest: ["chest"],
  back: ["lats", "traps", "traps-middle", "lowerback"],
  shoulders: ["front-shoulders", "rear-shoulders"],
  arms: ["biceps", "triceps", "forearms"],
  core: ["abdominals", "obliques"],
  legs: ["quads", "hamstrings", "glutes", "calves"],
} as const satisfies Record<string, readonly MuscleGroup[]>;
export type BodyRegion = keyof typeof BODY_REGIONS;

export function untrainedRegions(sets: MuscleSets): BodyRegion[] {
  return (Object.keys(BODY_REGIONS) as BodyRegion[]).filter((region) =>
    BODY_REGIONS[region].every((group) => !sets[group]),
  );
}
