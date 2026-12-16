"use server";

import { z } from "zod";
import { Timestamp } from "firebase-admin/firestore";
import type { UserRecord } from "firebase-admin/auth";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { adminAction } from "@/lib/server/admin/action";
import { isSubscriptionActive, parseSubscription } from "@/lib/subscription";
import { lastDays } from "@/lib/admin/ai";
import {
  OVERVIEW_DAYS,
  RECENT_USERS,
  newestUsers,
  summarizeOverview,
  toMillis,
  type AdminOverview,
  type OverviewUser,
  type OverviewWorkout,
} from "@/lib/admin/overview";
import type { AdminResult } from "@/lib/errors/admin";

// Admin "Overview" (roadmap 5.3): users and activity. Premium, AI and the catalog come from their own sections'
// queries on the client, so this action reads only what no other page loads.

/** Every Auth account (1000 per call). Free and quick for now; past a few thousand users cache it in `stats/admin`. */
async function allAuthUsers(): Promise<UserRecord[]> {
  const all: UserRecord[] = [];
  let pageToken: string | undefined;
  do {
    const page = await adminAuth.listUsers(1000, pageToken);
    all.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return all;
}

export async function getOverview(idToken: string): Promise<AdminResult<AdminOverview>> {
  return adminAction(idToken, z.undefined(), undefined, async () => {
    const now = Date.now();
    const from = Date.parse(`${lastDays(OVERVIEW_DAYS, now)[0]}T00:00:00Z`);
    const [authUsers, history] = await Promise.all([
      allAuthUsers(),
      // Collection-group range query: needs the `workoutHistory.startedAt` field override in firestore.indexes.json.
      // Reads one document per workout of the last 14 days.
      adminDb
        .collectionGroup("workoutHistory")
        .where("startedAt", ">=", Timestamp.fromMillis(from))
        .select("startedAt")
        .get(),
    ]);

    const users: OverviewUser[] = authUsers.map((u) => ({
      uid: u.uid,
      email: u.email ?? null,
      createdAt: toMillis(u.metadata.creationTime),
      lastActiveAt: toMillis(u.metadata.lastRefreshTime) ?? toMillis(u.metadata.lastSignInTime),
    }));
    const workouts: OverviewWorkout[] = history.docs.flatMap((d) => {
      const uid = d.ref.parent.parent?.id;
      const startedAt = toMillis(d.get("startedAt"));
      return uid && startedAt !== null ? [{ uid, startedAt }] : [];
    });

    const recent = newestUsers(users, RECENT_USERS);
    const refs = recent.map((u) => adminDb.collection("users").doc(u.uid));
    const [docs, counts] = await Promise.all([
      refs.length ? adminDb.getAll(...refs) : Promise.resolve([]),
      Promise.all(refs.map((ref) => ref.collection("workoutHistory").count().get())),
    ]);

    return {
      ...summarizeOverview(users, workouts, now),
      recentUsers: recent.map((u, i) => ({
        uid: u.uid,
        email: u.email,
        createdAt: u.createdAt,
        premium: isSubscriptionActive(parseSubscription(docs[i]?.get("subscribed")), now),
        workouts: counts[i].data().count,
      })),
    };
  });
}
