// Shapes and pure helpers of the admin "Overview" (roadmap 5.3). No Firebase imports: used by
// lib/server/actions/admin/overview.ts, the admin UI and unit tests.
import { lastDays } from "@/lib/admin/ai";

/** Days in the signups and workouts charts; the "this week" numbers are the last 7 of them. */
export const OVERVIEW_DAYS = 14;
export const WEEK_DAYS = 7;
/** Rows in the "New users" table. */
export const RECENT_USERS = 5;

export type OverviewDay = {
  /** UTC day, YYYY-MM-DD. */
  day: string;
  signups: number;
  workouts: number;
};

export type OverviewRecentUser = {
  uid: string;
  email: string | null;
  createdAt: number | null;
  premium: boolean;
  workouts: number;
};

export type AdminOverview = {
  users: { total: number; newThisWeek: number };
  /** Distinct users in the last 7 days: opened the app (Auth) / saved at least one workout. */
  active: { signedIn: number; trained: number };
  workouts: { thisWeek: number; lastWeek: number };
  days: OverviewDay[];
  recentUsers: OverviewRecentUser[];
};

/** An Auth account as the overview needs it. */
export type OverviewUser = {
  uid: string;
  email: string | null;
  createdAt: number | null;
  /** Last token refresh (≈ the app was open), else last sign-in. */
  lastActiveAt: number | null;
};

export type OverviewWorkout = { uid: string; startedAt: number };

/** Epoch ms from a Firestore Timestamp, a number or a date string; null otherwise. */
export function toMillis(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") {
    return value.toMillis() as number;
  }
  return null;
}

const dayStart = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Counts of timestamps per UTC day (`days` oldest first); times outside the range are ignored. */
export function countByDay(times: number[], days: string[]): number[] {
  const index = new Map(days.map((day, i) => [day, i]));
  const counts = days.map(() => 0);
  for (const time of times) {
    const i = index.get(new Date(time).toISOString().slice(0, 10));
    if (i !== undefined) counts[i] += 1;
  }
  return counts;
}

/** Change of `current` against `previous` as a fraction (0.14 = +14%); null when there is nothing to compare to. */
export function changeRatio(current: number, previous: number): number | null {
  return previous > 0 ? (current - previous) / previous : null;
}

/** Newest accounts first, at most `limit` (accounts without a creation time go last). */
export function newestUsers<T extends { uid: string; createdAt: number | null }>(users: T[], limit: number): T[] {
  return [...users]
    .sort((a, b) => (b.createdAt ?? -1) - (a.createdAt ?? -1) || a.uid.localeCompare(b.uid))
    .slice(0, limit);
}

/**
 * Everything on the overview except the "New users" rows (the server joins those with user docs). The week is the
 * last 7 UTC days including today, the same days as the right half of the charts.
 */
export function summarizeOverview(
  users: OverviewUser[],
  workouts: OverviewWorkout[],
  now: number = Date.now(),
): Omit<AdminOverview, "recentUsers"> {
  const days = lastDays(OVERVIEW_DAYS, now);
  const weekStart = dayStart(days[OVERVIEW_DAYS - WEEK_DAYS]);
  const signups = countByDay(
    users.map((u) => u.createdAt).filter((t): t is number => t !== null),
    days,
  );
  const perDay = countByDay(
    workouts.map((w) => w.startedAt),
    days,
  );
  const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

  return {
    users: {
      total: users.length,
      newThisWeek: users.filter((u) => u.createdAt !== null && u.createdAt >= weekStart).length,
    },
    active: {
      signedIn: users.filter((u) => u.lastActiveAt !== null && u.lastActiveAt >= weekStart).length,
      trained: new Set(workouts.filter((w) => w.startedAt >= weekStart && w.startedAt <= now).map((w) => w.uid)).size,
    },
    workouts: {
      thisWeek: sum(perDay.slice(OVERVIEW_DAYS - WEEK_DAYS)),
      lastWeek: sum(perDay.slice(0, OVERVIEW_DAYS - WEEK_DAYS)),
    },
    days: days.map((day, i) => ({ day, signups: signups[i], workouts: perDay[i] })),
  };
}
