import { MUSCLE_GROUPS } from "@/data/exercise";
import type { MuscleGroup } from "@/types/common";

const KNOWN = new Set<string>(MUSCLE_GROUPS);

/**
 * `muscleGroup` is stored as a comma-separated string, in two formats: the catalog uses "biceps,triceps",
 * custom exercises "biceps, triceps". Returns the known groups in order, without duplicates; unknown values are dropped.
 */
export function parseMuscleGroups(value: string | undefined | null): MuscleGroup[] {
  if (!value) return [];
  const groups = value
    .split(",")
    .map((group) => group.trim().toLowerCase())
    .filter((group): group is MuscleGroup => KNOWN.has(group));
  return [...new Set(groups)];
}
