import { EXERCISE_EQUIPMENT } from "@/data/exercise";
import { parseMuscleGroups } from "@/lib/domain/muscleGroups";
import type { Exercise } from "@/types";

/** Drafts and archived exercises stay in the admin panel; everything else (including docs without a status) is live. */
export function isPublishedExercise(exercise: Pick<Exercise, "status">): boolean {
  return exercise.status === undefined || exercise.status === "published";
}

/**
 * Whether an exercise can be done with the user's equipment. EXERCISE_EQUIPMENT is ordered from least to most, so a
 * gym fits everything and bodyweight fits only bodyweight exercises. Exercises without equipment fit any setup, and
 * an unknown setup filters nothing.
 */
export function fitsEquipment(exercise: Pick<Exercise, "equipment">, userEquipment: string | undefined): boolean {
  const needs = exercise.equipment ? EXERCISE_EQUIPMENT.indexOf(exercise.equipment) : -1;
  const has = EXERCISE_EQUIPMENT.indexOf(userEquipment as (typeof EXERCISE_EQUIPMENT)[number]);
  if (needs < 0 || has < 0) return true;
  return needs <= has;
}

/** Exercises the AI may pick from: any of the requested muscle groups (all when none) and doable with the equipment. */
export function filterExercisesForAi(exercises: Exercise[], groups: string[], equipment?: string): Exercise[] {
  const wanted = new Set(groups.map((g) => g.trim().toLowerCase()));
  return exercises.filter(
    (ex) =>
      fitsEquipment(ex, equipment) &&
      (wanted.size === 0 || parseMuscleGroups(ex.muscleGroup).some((group) => wanted.has(group))),
  );
}
