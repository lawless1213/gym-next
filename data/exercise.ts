export const DIFFICULTY = ["beginner", "intermediate", "advanced"];
export const EQUIPMENT_GROUPS = ["gym", "home-dumbbells", "bodyweight-only"];
/** Catalog exercise equipment, from least to most: what the exercise needs at minimum (same keys as EQUIPMENT_GROUPS). */
export const EXERCISE_EQUIPMENT = ["bodyweight-only", "home-dumbbells", "gym"] as const;
export const EXERCISE_STATUSES = ["draft", "published", "archived"] as const;
export const MUSCLE_GROUPS = [
  "abdominals",
  "biceps",
  "calves",
  "chest",
  "forearms",
  "front-shoulders",
  "glutes",
  "hamstrings",
  "hands",
  "lats",
  "lowerback",
  "obliques",
  "quads",
  "rear-shoulders",
  "traps",
  "traps-middle",
  "triceps",
] as const;
export const GOALS = ["strength", "hypertrophy", "endurance", "mobility"];
export const SPLIT_TYPES = ["full_body", "upper_lower", "ppl", "bro_split", "custom"];
