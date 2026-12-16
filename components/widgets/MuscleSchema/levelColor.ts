import type { MuscleLevel } from "@/lib/domain/trainedMuscles";

/** Share of the muscle colour per level, mixed into the page background so it works in both themes. */
const LEVEL_MIX: Record<Exclude<MuscleLevel, 0>, number> = { 1: 32, 2: 62, 3: 100 };

/** Fill of a trained muscle on the schema, and of the matching legend swatch. */
export function muscleLevelColor(level: Exclude<MuscleLevel, 0>): string {
  return `color-mix(in oklab, var(--muscle) ${LEVEL_MIX[level]}%, var(--background))`;
}
