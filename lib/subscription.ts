// Single source of truth for subscription state.
// Pure module: safe to import from client components and from server code.
import type { Subscription, UserSubscription } from "@/types/subscribe";
import { FREE_AI_TRIES, subscriptionSchema } from "@/lib/schemas/subscription.schema";

export const DEFAULT_SUBSCRIPTION: Subscription = {
  plan: null,
  status: "none",
  expiresAt: null,
  freeAiTries: FREE_AI_TRIES,
  source: null,
  note: null,
};

/** Normalizes raw Firestore data (missing fields, Timestamps, junk) into a valid Subscription. */
export function parseSubscription(raw: unknown): Subscription {
  if (raw == null || typeof raw !== "object") return { ...DEFAULT_SUBSCRIPTION, freeAiTries: 0 };
  return subscriptionSchema.parse(raw);
}

/** The only place that decides whether a subscription grants premium access. */
export function isSubscriptionActive(sub: Subscription, now: number = Date.now()): boolean {
  if (!sub.plan) return false;
  if (sub.status !== "active" && sub.status !== "trialing") return false;
  if (sub.plan === "lifetime") return true;
  return sub.expiresAt !== null && sub.expiresAt > now;
}

export function toUserSubscription(raw: unknown, now: number = Date.now()): UserSubscription {
  const sub = parseSubscription(raw);
  return { ...sub, isActive: isSubscriptionActive(sub, now) };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Premium granted or extended by an admin for `days`. An active subscription is extended from its end,
 * anything else starts now. A lifetime plan stays lifetime (nothing to extend). Free AI tries are kept.
 */
export function grantManualPremium(
  current: Subscription,
  { days, note, now = Date.now() }: { days: number; note: string | null; now?: number },
): Subscription {
  if (current.plan === "lifetime" && isSubscriptionActive(current, now)) {
    return { ...current, source: current.source ?? "manual", note: note ?? current.note };
  }
  const base = isSubscriptionActive(current, now) && current.expiresAt ? current.expiresAt : now;
  return {
    ...current,
    plan: current.plan && current.plan !== "lifetime" ? current.plan : "monthly",
    status: "active",
    expiresAt: base + days * DAY_MS,
    source: "manual",
    note,
  };
}

/** Ends premium access now. Plan, source and the end date stay for history; `isActive` becomes false. */
export function cancelSubscription(current: Subscription): Subscription {
  return { ...current, status: "canceled" };
}
