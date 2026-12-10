// Shapes and pure helpers of the admin "Users" section (roadmap 5.1). No Firebase imports: used by the
// server actions (lib/server/actions/admin/users.ts) and the admin UI, and covered by unit tests.
import { toUserSubscription } from "@/lib/subscription";
import { FREE_AI_TRIES } from "@/lib/schemas/subscription.schema";
import type { UserSubscription } from "@/types/subscribe";

export const ADMIN_USER_FILTERS = ["all", "premium", "free", "admins", "blocked"] as const;
export type AdminUserFilter = (typeof ADMIN_USER_FILTERS)[number];

export const ADMIN_USERS_PAGE_SIZE = 25;

/** "Ends soon" warning window for active subscriptions. */
export const ENDS_SOON_MS = 3 * 24 * 60 * 60 * 1000;

export type AdminUserRow = {
  uid: string;
  email: string | null;
  displayName: string | null;
  /** Sign-in providers, e.g. "password", "google.com", "github.com". */
  providers: string[];
  createdAt: number | null;
  /** Last token refresh (≈ last time the app was open), else last sign-in. */
  lastActiveAt: number | null;
  isAdmin: boolean;
  disabled: boolean;
  subscription: UserSubscription;
  /** Active Premium that ends within ENDS_SOON_MS (shown as a warning). */
  endsSoon: boolean;
  /** Premium requests used today (UTC day, same as the AI guard). */
  aiToday: number;
};

export type AdminUserDetails = AdminUserRow & {
  counts: { workouts: number; routines: number; exercises: number };
  lastWorkoutAt: number | null;
  emailVerified: boolean;
};

/** Subset of firebase-admin's UserRecord the row needs (kept structural so tests don't need the SDK). */
export type AuthUserLike = {
  email?: string;
  displayName?: string;
  disabled?: boolean;
  emailVerified?: boolean;
  customClaims?: Record<string, unknown>;
  providerData?: { providerId: string }[];
  metadata?: { creationTime?: string; lastSignInTime?: string; lastRefreshTime?: string | null };
};

export const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

const toMs = (value: unknown): number | null => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") {
    return value.toMillis() as number;
  }
  return null;
};

/**
 * Joins `users/{uid}` (Firestore) and the Auth record into one row. Auth wins for identity and access
 * (email, claims, disabled); the doc gives subscription and AI usage. Either side may be missing.
 */
export function toAdminUserRow(
  uid: string,
  doc: Record<string, unknown> | undefined,
  auth: AuthUserLike | null,
  now: number,
): AdminUserRow {
  const account = (doc?.account ?? {}) as { email?: string | null; role?: string | null; disabled?: boolean };
  const usage = doc?.aiUsage as { day?: string; count?: number } | undefined;

  const subscription = doc
    ? toUserSubscription(doc.subscribed, now)
    : toUserSubscription({ freeAiTries: FREE_AI_TRIES }, now);

  return {
    uid,
    email: auth?.email ?? account.email ?? null,
    displayName: auth?.displayName || (typeof doc?.displayName === "string" && doc.displayName) || null,
    providers: auth?.providerData?.map((p) => p.providerId) ?? [],
    createdAt: toMs(auth?.metadata?.creationTime) ?? toMs(doc?.createdAt),
    lastActiveAt: toMs(auth?.metadata?.lastRefreshTime) ?? toMs(auth?.metadata?.lastSignInTime),
    isAdmin: auth ? auth.customClaims?.admin === true : account.role === "admin",
    disabled: auth ? auth.disabled === true : account.disabled === true,
    subscription,
    endsSoon: subscription.isActive && subscription.expiresAt !== null && subscription.expiresAt - now < ENDS_SOON_MS,
    aiToday: usage?.day === utcDay(now) ? (usage.count ?? 0) : 0,
  };
}

/** Exact filter on finished rows (the query narrows by indexed fields; expiry needs `now`). */
export function matchesFilter(row: AdminUserRow, filter: AdminUserFilter): boolean {
  switch (filter) {
    case "premium":
      return row.subscription.isActive;
    case "free":
      return !row.subscription.isActive;
    case "admins":
      return row.isAdmin;
    case "blocked":
      return row.disabled;
    default:
      return true;
  }
}
