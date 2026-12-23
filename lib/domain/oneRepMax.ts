// One-rep max estimate (roadmap 4.5): Epley's formula on completed sets, the per-workout series for the strength
// chart, working weights from a 1RM, and the CSV export of workout history. Pure: no Firebase, no DOM.

/** Above this many reps the estimate overshoots too much to be useful, so such sets are left out. */
export const E1RM_MAX_REPS = 12;
/** Shares of 1RM shown as working weights. */
export const E1RM_PERCENTS = [90, 80, 70, 60] as const;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Epley: weight × (1 + reps / 30); a single rep is the weight itself. Null when it can't be estimated. */
export function epley(weight: number, reps: number): number | null {
  if (!(weight > 0) || !Number.isInteger(reps) || reps < 1 || reps > E1RM_MAX_REPS) return null;
  return reps === 1 ? weight : round1(weight * (1 + reps / 30));
}

type SetLike = { weight: number; reps: number; completed: boolean };

/** Best estimate among completed sets, or null. */
export function bestE1rm(sets: SetLike[]): number | null {
  let best: number | null = null;
  for (const set of sets) {
    if (!set.completed) continue;
    const value = epley(set.weight, set.reps);
    if (value !== null && (best === null || value > best)) best = value;
  }
  return best;
}

/** Best known 1RM of a record: its stored best estimate, else the estimate of the record set itself. */
export function recordE1rm(record: { weight: number; reps: number; e1rm?: number } | undefined): number | null {
  if (!record) return null;
  const own = epley(record.weight, record.reps);
  const stored = typeof record.e1rm === "number" && record.e1rm > 0 ? record.e1rm : null;
  return stored === null ? own : own === null ? stored : Math.max(stored, own);
}

/** Working weight at `percent` of a 1RM, rounded to the nearest 0.5. */
export function percentOf(e1rm: number, percent: number): number {
  return Math.round(((e1rm * percent) / 100) * 2) / 2;
}

type WorkoutLike = {
  startedAt: unknown;
  name?: string;
  exercises: { id: string; name: unknown; isQuick?: boolean; sets: SetLike[] }[];
};

export type E1rmPoint = { at: number; value: number };

/** Epoch ms from an ISO string, a Date, a number or a Firestore-like timestamp. */
export function toEpoch(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  if (value instanceof Date) return value.getTime();
  if (value && typeof value === "object") {
    const v = value as { toMillis?: () => number; seconds?: number };
    if (typeof v.toMillis === "function") return v.toMillis();
    if (typeof v.seconds === "number") return v.seconds * 1000;
  }
  return null;
}

/** One point per workout that has an estimate for the exercise (its best set), oldest first. */
export function e1rmSeries(workouts: WorkoutLike[], exerciseId: string): E1rmPoint[] {
  const points: E1rmPoint[] = [];
  for (const workout of workouts) {
    const at = toEpoch(workout.startedAt);
    if (at === null) continue;
    let best: number | null = null;
    for (const exercise of workout.exercises ?? []) {
      if (exercise.id !== exerciseId || exercise.isQuick) continue;
      const value = bestE1rm(exercise.sets ?? []);
      if (value !== null && (best === null || value > best)) best = value;
    }
    if (best !== null) points.push({ at, value: best });
  }
  return points.sort((a, b) => a.at - b.at);
}

/** Exercises that have at least one estimate, the one with the most points first (ties: latest workout). */
export function exercisesWithE1rm(
  workouts: WorkoutLike[],
): { id: string; name: unknown; points: number; last: number }[] {
  const byId = new Map<string, { id: string; name: unknown; points: number; last: number }>();
  for (const workout of workouts) {
    const at = toEpoch(workout.startedAt) ?? 0;
    for (const exercise of workout.exercises ?? []) {
      if (exercise.isQuick || bestE1rm(exercise.sets ?? []) === null) continue;
      const entry = byId.get(exercise.id) ?? { id: exercise.id, name: exercise.name, points: 0, last: 0 };
      entry.points += 1;
      entry.last = Math.max(entry.last, at);
      byId.set(exercise.id, entry);
    }
  }
  return [...byId.values()].sort((a, b) => b.points - a.points || b.last - a.last);
}

// ── CSV export ──────────────────────────────────────────────────────────────

export const CSV_COLUMNS = [
  "date",
  "workout",
  "exercise",
  "set",
  "weight",
  "unit",
  "reps",
  "completed",
  "e1rm",
] as const;

/** RFC 4180 field: quoted when it holds a comma, quote or line break; formula-like text is defused for spreadsheets. */
export function csvField(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const pad = (n: number) => String(n).padStart(2, "0");
const localDateTime = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * One row per set, oldest workout first, with a BOM so Excel reads UTF-8 (Cyrillic names). `exerciseName` turns the
 * stored (localized) name into text; `unit` is the user's weight unit, in which the values were entered.
 */
export function historyCsv(workouts: WorkoutLike[], exerciseName: (name: unknown) => string, unit: string): string {
  const rows: string[] = [CSV_COLUMNS.join(",")];
  const sorted = [...workouts].sort((a, b) => (toEpoch(a.startedAt) ?? 0) - (toEpoch(b.startedAt) ?? 0));
  for (const workout of sorted) {
    const at = toEpoch(workout.startedAt);
    const date = at === null ? "" : localDateTime(at);
    for (const exercise of workout.exercises ?? []) {
      (exercise.sets ?? []).forEach((set, i) => {
        const e1rm = set.completed ? epley(set.weight, set.reps) : null;
        rows.push(
          [
            date,
            workout.name ?? "",
            exerciseName(exercise.name),
            i + 1,
            set.weight,
            unit,
            set.reps,
            set.completed,
            e1rm,
          ]
            .map(csvField)
            .join(","),
        );
      });
    }
  }
  return `\uFEFF${rows.join("\r\n")}\r\n`;
}
