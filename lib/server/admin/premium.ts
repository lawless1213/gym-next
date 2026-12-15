import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/firebase-admin";
import { AdminActionError } from "@/lib/server/admin/action";
import { logAdminAction } from "@/lib/server/admin/log";
import { grantManualPremium, isSubscriptionActive, parseSubscription } from "@/lib/subscription";
import type { Subscription } from "@/types/subscribe";

/** Firestore keeps `expiresAt` as a Timestamp (see types/subscribe.ts). */
export function subscriptionForFirestore(sub: Subscription) {
  return { ...sub, expiresAt: sub.expiresAt === null ? null : Timestamp.fromMillis(sub.expiresAt) };
}

/**
 * Grants Premium for N days, or extends an active subscription from its end (lib/subscription.ts), and logs it.
 * Shared by the user card and the Subscriptions page. Returns whether it was an extension.
 */
export async function grantPremiumTo(adminUid: string, uid: string, days: number, note: string | null) {
  const ref = adminDb.collection("users").doc(uid);
  const extended = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new AdminActionError("NOT_FOUND");
    const current = parseSubscription(snap.get("subscribed"));
    const wasActive = isSubscriptionActive(current);
    tx.update(ref, { subscribed: subscriptionForFirestore(grantManualPremium(current, { days, note })) });
    return wasActive;
  });
  await logAdminAction({
    adminUid,
    action: extended ? "subscription.extend" : "subscription.grant",
    targetUid: uid,
    details: { days, note },
  });
  return extended;
}
