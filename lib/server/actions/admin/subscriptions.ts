"use server";

import { z } from "zod";
import { Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { adminAction } from "@/lib/server/admin/action";
import { grantPremiumTo } from "@/lib/server/admin/premium";
import { monthStartUtc, toSubscriptionRow, type AdminSubscriptionRow } from "@/lib/admin/subscriptions";
import type { AdminResult } from "@/lib/errors/admin";

// Admin "Subscriptions" section. Until payments (roadmap 4.1, then 5.6) Premium is only granted by hand, so this is
// an overview of everyone who has or had a plan, plus a grant form. Every action: adminAction → Admin SDK → audit log.

const PLANS = ["monthly", "yearly", "lifetime"];

export type AdminSubscriptionsData = {
  rows: AdminSubscriptionRow[];
  /** Manual grants and extensions this calendar month (UTC), from the audit log. */
  grantedThisMonth: number;
};

/**
 * Everyone with a plan (current or ended), with emails from Auth. Loaded whole: with manual grants only, this is a
 * few dozen docs. Once payments bring many subscribers, page it like the users list.
 */
export async function listSubscriptions(idToken: string): Promise<AdminResult<AdminSubscriptionsData>> {
  return adminAction(idToken, z.undefined(), undefined, async () => {
    const now = Date.now();
    const [snap, grants] = await Promise.all([
      adminDb.collection("users").where("subscribed.plan", "in", PLANS).get(),
      // Uses the audit log index (type + createdAt).
      adminDb
        .collection("adminLog")
        .where("type", "==", "subscription")
        .where("createdAt", ">=", Timestamp.fromMillis(monthStartUtc(now)))
        .orderBy("createdAt", "desc")
        .get(),
    ]);

    const emails = new Map<string, string | null>();
    const uids = snap.docs.map((d) => d.id);
    for (let i = 0; i < uids.length; i += 100) {
      const { users } = await adminAuth.getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })));
      for (const u of users) emails.set(u.uid, u.email ?? null);
    }

    const rows = snap.docs
      .map((d) =>
        toSubscriptionRow(
          d.id,
          emails.get(d.id) ?? (d.get("account.email") as string | null) ?? null,
          d.get("subscribed"),
          now,
        ),
      )
      .filter((row): row is AdminSubscriptionRow => row !== null);
    const grantedThisMonth = grants.docs.filter((d) =>
      ["subscription.grant", "subscription.extend"].includes(d.get("action")),
    ).length;
    return { rows, grantedThisMonth };
  });
}

const grantByEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  days: z.number().int().min(1).max(3650),
  note: z.string().trim().max(100).nullable().default(null),
});

/** Grants (or extends) Premium for an existing account found by email; the user card does the same by uid. */
export async function grantPremiumByEmail(
  idToken: string,
  input: z.input<typeof grantByEmailSchema>,
): Promise<AdminResult<{ extended: boolean }>> {
  return adminAction(idToken, grantByEmailSchema, input, async (adminUid, { email, days, note }) => {
    const user = await adminAuth.getUserByEmail(email); // auth/user-not-found → NOT_FOUND
    return { extended: await grantPremiumTo(adminUid, user.uid, days, note) };
  });
}
