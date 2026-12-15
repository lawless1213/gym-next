import type { LocalizedText } from "@/types/common";
import type { EXERCISE_EQUIPMENT, EXERCISE_STATUSES } from "@/data/exercise";

/** Catalog visibility (admin 5.2). A catalog doc without `status` is published (older docs predate the field). */
export type ExerciseStatus = (typeof EXERCISE_STATUSES)[number];
/** Least equipment an exercise needs: bodyweight < dumbbells < gym. Not set = fits any setup. */
export type ExerciseEquipment = (typeof EXERCISE_EQUIPMENT)[number];

export interface Exercise {
  id: string;
  name: LocalizedText | string;
  description: LocalizedText | string;
  muscleGroup: string;
  imageUrl: string;
  isCustom: boolean;
  status?: ExerciseStatus;
  equipment?: ExerciseEquipment | null;
}

export interface RoutinesExercise {
  exerciseId: string;
  name: LocalizedText;
  muscleGroup: string;
  isCustom: boolean;
}
