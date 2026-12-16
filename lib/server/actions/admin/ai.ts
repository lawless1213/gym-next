"use server";

import { z } from "zod";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { adminAction } from "@/lib/server/admin/action";
import { isSubscriptionActive, parseSubscription } from "@/lib/subscription";
import { FREE_AI_TRIES } from "@/lib/schemas/subscription.schema";
import { PREMIUM_DAILY_AI_LIMIT } from "@/lib/config/aiLimits";
import { aiStatsDay } from "@/lib/domain/aiStats";
import { AI_MAX_RANGE, lastDays, toAiDay, topUserIds, type AdminAiStats, type AiTopUser } from "@/lib/admin/ai";
import type { AdminResult } from "@/lib/errors/admin";

// Admin "AI and limits" (roadmap 5.4): reads the daily `aiStats` documents written by the AI guard.

/** The last 30 days of statistics (the page shows 7 / 14 / 30 of them) and today's most active users. */
export async function getAiStats(idToken: string): Promise<AdminResult<AdminAiStats>> {
  return adminAction(idToken, z.undefined(), undefined, async () => {
    const dayIds = lastDays(AI_MAX_RANGE);
    const snaps = await adminDb.getAll(...dayIds.map((id) => adminDb.collection("aiStats").doc(id)));
    const days = snaps.map((snap, i) => toAiDay(dayIds[i], snap.exists ? snap.data() : undefined));

    const today = snaps[snaps.length - 1];
    const top = topUserIds(today.exists ? today.get("users") : undefined);
    if (top.length === 0) return { days, topUsers: [] };

    const uids = top.map((u) => u.uid);
    const [{ users: authUsers }, userDocs] = await Promise.all([
      adminAuth.getUsers(uids.map((uid) => ({ uid }))),
      adminDb.getAll(...uids.map((uid) => adminDb.collection("users").doc(uid))),
    ]);
    const emails = new Map(authUsers.map((u) => [u.uid, u.email ?? null]));
    const day = aiStatsDay();

    const topUsers = top.map(({ uid, requests }, i): AiTopUser => {
      const doc = userDocs[i];
      const sub = parseSubscription(doc.get("subscribed"));
      const premium = isSubscriptionActive(sub);
      const usage = doc.get("aiUsage") as { day?: string; count?: number } | undefined;
      const used = premium ? (usage?.day === day ? (usage.count ?? 0) : 0) : sub.freeAiTries;
      return {
        uid,
        email: emails.get(uid) ?? null,
        requests,
        premium,
        used,
        limit: premium ? PREMIUM_DAILY_AI_LIMIT : FREE_AI_TRIES,
        atLimit: premium ? used >= PREMIUM_DAILY_AI_LIMIT : used <= 0,
      };
    });
    return { days, topUsers };
  });
}
