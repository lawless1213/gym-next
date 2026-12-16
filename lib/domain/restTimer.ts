// Rest timer between sets (roadmap 4.3): settings kept in `users/{uid}.restTimer` (written by the client, like
// theme or units) and pure helpers for the countdown. No browser or Firebase imports: covered by unit tests.

/** Durations offered in the settings sheet, in seconds. */
export const REST_PRESETS = [30, 60, 90, 120, 180] as const;
/** What the −/+ buttons add or take away, in seconds. */
export const REST_STEP = 15;
export const REST_MIN = 15;
export const REST_MAX = 600;
/** Cap on per-exercise durations stored in the user doc. */
export const REST_OVERRIDES_MAX = 200;

export type RestSettings = {
  /** Default rest, seconds. */
  seconds: number;
  /** Start the timer when a set is checked off. */
  autoStart: boolean;
  sound: boolean;
  vibrate: boolean;
  /** Own rest for some exercises, seconds, by exercise id. */
  perExercise: Record<string, number>;
};

export const DEFAULT_REST_SETTINGS: RestSettings = {
  seconds: 120,
  autoStart: true,
  sound: true,
  vibrate: true,
  perExercise: {},
};

const isRestSeconds = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= REST_MIN && value <= REST_MAX;

const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/** Settings from the user doc; anything missing or malformed falls back to the defaults, field by field. */
export function parseRestSettings(raw: unknown): RestSettings {
  const data = asObject(raw);
  const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
  const perExercise = Object.fromEntries(
    Object.entries(asObject(data.perExercise))
      .filter((entry): entry is [string, number] => isRestSeconds(entry[1]))
      .slice(0, REST_OVERRIDES_MAX),
  );
  return {
    seconds: isRestSeconds(data.seconds) ? data.seconds : DEFAULT_REST_SETTINGS.seconds,
    autoStart: flag(data.autoStart, DEFAULT_REST_SETTINGS.autoStart),
    sound: flag(data.sound, DEFAULT_REST_SETTINGS.sound),
    vibrate: flag(data.vibrate, DEFAULT_REST_SETTINGS.vibrate),
    perExercise,
  };
}

export const restSecondsFor = (settings: RestSettings, exerciseId: string) =>
  settings.perExercise[exerciseId] ?? settings.seconds;

/** Sets (seconds) or clears (null) an exercise's own rest. At the cap, the oldest entry makes room. */
export function withExerciseRest(settings: RestSettings, exerciseId: string, seconds: number | null): RestSettings {
  const { [exerciseId]: _previous, ...rest } = settings.perExercise;
  if (seconds === null) return { ...settings, perExercise: rest };
  const kept = Object.entries(rest).slice(-(REST_OVERRIDES_MAX - 1));
  return { ...settings, perExercise: { ...Object.fromEntries(kept), [exerciseId]: seconds } };
}

export type SetRef = { exerciseId: string; setIndex: number };

/**
 * The set to do after `done` (treated as completed even if the state hasn't caught up yet): the next open set of the
 * same exercise, then of the following exercises (wrapping round), then an earlier skipped one. Null when all are done.
 */
export function nextOpenSet(exercises: { id: string; sets: { completed: boolean }[] }[], done: SetRef): SetRef | null {
  const isOpen = (exerciseId: string, setIndex: number, completed: boolean) =>
    !completed && !(exerciseId === done.exerciseId && setIndex === done.setIndex);
  const at = exercises.findIndex((e) => e.id === done.exerciseId);
  const order = at < 0 ? exercises : [...exercises.slice(at), ...exercises.slice(0, at)];

  for (const [k, exercise] of order.entries()) {
    const from = k === 0 && at >= 0 ? done.setIndex + 1 : 0;
    for (let i = from; i < exercise.sets.length; i++) {
      if (isOpen(exercise.id, i, exercise.sets[i].completed)) return { exerciseId: exercise.id, setIndex: i };
    }
  }
  if (at >= 0) {
    const sets = exercises[at].sets;
    for (let i = 0; i < Math.min(done.setIndex, sets.length); i++) {
      if (isOpen(done.exerciseId, i, sets[i].completed)) return { exerciseId: done.exerciseId, setIndex: i };
    }
  }
  return null;
}

export type RestRun = {
  /** The exercise whose set started this rest (its own duration and settings apply). */
  exerciseId: string;
  startedAt: number;
  /** Epoch ms. The countdown is computed from it, so a locked phone or a throttled tab doesn't drift. */
  endsAt: number;
  next: SetRef | null;
};

export function startRun(seconds: number, exerciseId: string, next: SetRef | null, now: number): RestRun {
  return { exerciseId, startedAt: now, endsAt: now + seconds * 1000, next };
}

/** −/+ on a running timer. Taking it to zero or below ends the rest quietly (null), as if skipped. */
export function adjustRun(run: RestRun, deltaSeconds: number, now: number): RestRun | null {
  const endsAt = run.endsAt + deltaSeconds * 1000;
  return endsAt - now <= 0 ? null : { ...run, endsAt };
}

/** Share of the rest still left, 0…1, for the ring. */
export function remainingShare(run: RestRun, now: number): number {
  const total = run.endsAt - run.startedAt;
  return total > 0 ? Math.min(1, Math.max(0, (run.endsAt - now) / total)) : 0;
}

/** "1:24" from milliseconds, rounded up while counting down (so it shows 0:01, not 0:00, in the last second). */
export function formatRestClock(ms: number, roundUp = true): string {
  const total = Math.max(0, roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
