// Shapes and pure helpers of the admin "Subscriptions" section. Until payments (roadmap 4.1) every Premium is granted
// by hand, so this is an overview of who has it, whose ends soon and whose has ended, plus a grant form.
// No Firebase imports: used by lib/server/actions/admin/subscriptions.ts, the admin UI and unit tests.
import { toUserSubscription } from "@/lib/subscription";
import type { PlanId, SubscriptionSource } from "@/types/subscribe";

/** Grant periods in days and reasons, shared by the user card and the grant form here. */
export const PREMIUM_PERIODS = ["7", "30", "90", "365"] as const;
export const PREMIUM_REASONS = ["tester", "compensation", "gift", "other"] as const;
export type PremiumReason = (typeof PREMIUM_REASONS)[number];
export const isPremiumReason = (value: unknown): value is PremiumReason =>
  (PREMIUM_REASONS as readonly unknown[]).includes(value);

export const SUBSCRIPTION_FILTERS = ["active", "expiring", "expired", "all"] as const;
export type SubscriptionFilter = (typeof SUBSCRIPTION_FILTERS)[number];

/** "Ends soon" window of this page (the users list warns 3 days ahead; here the overview looks a week out). */
export const EXPIRING_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
/** "Ended recently" window of the overview card. */
export const RECENTLY_EXPIRED_DAYS = 30;

export type SubscriptionState = "active" | "expiring" | "expired";

export type AdminSubscriptionRow = {
  uid: string;
  email: string | null;
  plan: PlanId | null;
  source: SubscriptionSource | null;
  note: string | null;
  /** Epoch ms; null = no end date (lifetime). */
  expiresAt: number | null;
  state: SubscriptionState;
};

/** A user doc's `subscribed` as a row, or null when the user never had a plan. */
export function toSubscriptionRow(
  uid: string,
  email: string | null,
  rawSubscription: unknown,
  now: number = Date.now(),
): AdminSubscriptionRow | null {
  const sub = toUserSubscription(rawSubscription, now);
  if (!sub.plan) return null;
  const state: SubscriptionState = !sub.isActive
    ? "expired"
    : sub.expiresAt !== null && sub.expiresAt - now <= EXPIRING_DAYS * DAY_MS
      ? "expiring"
      : "active";
  return { uid, email, plan: sub.plan, source: sub.source, note: sub.note, expiresAt: sub.expiresAt, state };
}

export function matchesSubscriptionFilter(row: AdminSubscriptionRow, filter: SubscriptionFilter, query: string) {
  // "Active" includes the ones ending soon: they are still Premium today.
  const byState = filter === "all" || (filter === "active" ? row.state !== "expired" : row.state === filter);
  const q = query.trim().toLowerCase();
  return byState && (!q || (row.email ?? "").toLowerCase().includes(q) || row.uid === query.trim());
}

/** Soonest end first among current ones (no end date last); most recently ended first among expired ones. */
export function sortSubscriptions(rows: AdminSubscriptionRow[]): AdminSubscriptionRow[] {
  const end = (r: AdminSubscriptionRow) => r.expiresAt ?? Number.POSITIVE_INFINITY;
  return [...rows].sort((a, b) => {
    const aExpired = a.state === "expired";
    const bExpired = b.state === "expired";
    if (aExpired !== bExpired) return aExpired ? 1 : -1;
    const diff = aExpired ? end(b) - end(a) : end(a) - end(b);
    return diff || (a.email ?? a.uid).localeCompare(b.email ?? b.uid);
  });
}

export type SubscriptionStats = { active: number; expiring: number; recentlyExpired: number };

export function subscriptionStats(rows: AdminSubscriptionRow[], now: number = Date.now()): SubscriptionStats {
  return {
    active: rows.filter((r) => r.state !== "expired").length,
    expiring: rows.filter((r) => r.state === "expiring").length,
    recentlyExpired: rows.filter(
      (r) => r.state === "expired" && r.expiresAt !== null && now - r.expiresAt <= RECENTLY_EXPIRED_DAYS * DAY_MS,
    ).length,
  };
}

/** Start of the current month in UTC (for "granted this month"). */
export function monthStartUtc(now: number = Date.now()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}
