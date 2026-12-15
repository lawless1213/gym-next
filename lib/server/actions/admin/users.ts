"use server";

import { z } from "zod";
import { FieldValue, Timestamp, type DocumentSnapshot, type Query } from "firebase-admin/firestore";
import type { UserRecord } from "firebase-admin/auth";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { requireAdmin } from "@/lib/server/auth/requireAdmin";
import { logAdminAction } from "@/lib/server/admin/log";
import { deleteUserDataByUid } from "@/lib/server/data/userData";
import { reportError } from "@/lib/monitoring";
import { cancelSubscription, grantManualPremium, isSubscriptionActive, parseSubscription } from "@/lib/subscription";
import { FREE_AI_TRIES } from "@/lib/schemas/subscription.schema";
import { normalizeEmailQuery } from "@/lib/userAccount";
import {
  ADMIN_USER_FILTERS,
  ADMIN_USERS_PAGE_SIZE,
  matchesFilter,
  toAdminUserRow,
  type AdminUserDetails,
  type AdminUserRow,
} from "@/lib/admin/users";
import type { AdminErrorCode, AdminResult } from "@/lib/errors/admin";
import type { Subscription } from "@/types/subscribe";

// Admin "Users" section (roadmap 5.1). Every action: requireAdmin → zod → Admin SDK → audit log.
// Firestore rules don't apply to the Admin SDK, so these checks are the only protection.

const users = () => adminDb.collection("users");
const uidSchema = z.string().trim().min(1).max(128);

class AdminActionError extends Error {
  constructor(public code: AdminErrorCode) {
    super(code);
  }
}

/** requireAdmin + input validation + error mapping, shared by every action below. */
async function adminAction<I, T>(
  idToken: string,
  schema: z.ZodType<I>,
  input: unknown,
  run: (adminUid: string, input: I) => Promise<T>,
): Promise<{ ok: true; data: T } | { ok: false; error: AdminErrorCode }> {
  const access = await requireAdmin(idToken);
  if (!access.ok) return { ok: false, error: access.error };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_INPUT" };

  try {
    return { ok: true, data: await run(access.uid, parsed.data) };
  } catch (error) {
    if (error instanceof AdminActionError) return { ok: false, error: error.code };
    if (isAuthNotFound(error)) return { ok: false, error: "NOT_FOUND" };
    reportError(error, "admin action failed");
    return { ok: false, error: "FAILED" };
  }
}

function isAuthNotFound(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "auth/user-not-found";
}

async function authUsersByUid(uids: string[]): Promise<Map<string, UserRecord>> {
  if (uids.length === 0) return new Map();
  const { users: found } = await adminAuth.getUsers(uids.map((uid) => ({ uid })));
  return new Map(found.map((u) => [u.uid, u]));
}

/** Firestore keeps `expiresAt` as a Timestamp (see types/subscribe.ts). */
function subscriptionForFirestore(sub: Subscription) {
  return { ...sub, expiresAt: sub.expiresAt === null ? null : Timestamp.fromMillis(sub.expiresAt) };
}

// ── Reads ───────────────────────────────────────────────────────────────────

const listSchema = z.object({
  filter: z.enum(ADMIN_USER_FILTERS).default("all"),
  query: z.string().max(200).default(""),
  /** Opaque: last doc id (browse) or last emailLower (search), from the previous page. */
  cursor: z.string().max(400).nullable().default(null),
});

export type AdminUsersPage = { rows: AdminUserRow[]; nextCursor: string | null };

/**
 * One page of users. With a query: prefix search on `account.emailLower` (plus an exact uid match on the first
 * page). Without: newest first, narrowed by indexed fields (firestore.indexes.json). The exact filter runs on the
 * joined rows, so a page can hold fewer than PAGE_SIZE rows while `nextCursor` is still set.
 */
export async function listAdminUsers(
  idToken: string,
  input: z.input<typeof listSchema>,
): Promise<AdminResult<AdminUsersPage>> {
  return adminAction(idToken, listSchema, input, async (_adminUid, { filter, query, cursor }) => {
    const raw = query.trim();
    let snaps: DocumentSnapshot[];
    let nextCursor: string | null = null;

    if (raw) {
      const q = normalizeEmailQuery(raw);
      let ref: Query = users()
        .where("account.emailLower", ">=", q)
        .where("account.emailLower", "<", `${q}`)
        .orderBy("account.emailLower");
      if (cursor) ref = ref.startAfter(cursor);
      const result = await ref.limit(ADMIN_USERS_PAGE_SIZE + 1).get();
      snaps = result.docs;
      if (snaps.length > ADMIN_USERS_PAGE_SIZE) {
        snaps = snaps.slice(0, ADMIN_USERS_PAGE_SIZE);
        nextCursor = (snaps.at(-1)?.get("account.emailLower") as string | undefined) ?? null;
      }
      // A pasted uid finds the user directly.
      if (!cursor && /^[A-Za-z0-9]{20,128}$/.test(raw) && !snaps.some((s) => s.id === raw)) {
        const byId = await users().doc(raw).get();
        if (byId.exists) snaps = [byId, ...snaps];
      }
    } else {
      let ref: Query = users().orderBy("createdAt", "desc");
      if (filter === "premium") ref = ref.where("subscribed.status", "in", ["active", "trialing"]);
      if (filter === "admins") ref = ref.where("account.role", "==", "admin");
      if (filter === "blocked") ref = ref.where("account.disabled", "==", true);
      if (cursor) {
        const last = await users().doc(cursor).get();
        if (last.exists) ref = ref.startAfter(last);
      }
      const result = await ref.limit(ADMIN_USERS_PAGE_SIZE + 1).get();
      snaps = result.docs;
      if (snaps.length > ADMIN_USERS_PAGE_SIZE) {
        snaps = snaps.slice(0, ADMIN_USERS_PAGE_SIZE);
        nextCursor = snaps.at(-1)?.id ?? null;
      }
    }

    const now = Date.now();
    const auth = await authUsersByUid(snaps.map((s) => s.id));
    const rows = snaps
      .map((s) => toAdminUserRow(s.id, s.data(), auth.get(s.id) ?? null, now))
      .filter((row) => matchesFilter(row, filter));
    return { rows, nextCursor };
  });
}

/** Everything the expanded user card shows: the row + counts of their data and the last workout. */
export async function getAdminUser(idToken: string, uid: string): Promise<AdminResult<AdminUserDetails>> {
  return adminAction(idToken, uidSchema, uid, async (_adminUid, id) => {
    const ref = users().doc(id);
    const [snap, auth] = await Promise.all([ref.get(), adminAuth.getUser(id).catch(() => null)]);
    if (!snap.exists && !auth) throw new AdminActionError("NOT_FOUND");

    const [workouts, routines, exercises, last] = await Promise.all([
      ref.collection("workoutHistory").count().get(),
      ref.collection("routines").count().get(),
      ref.collection("exercises").count().get(),
      ref.collection("workoutHistory").orderBy("startedAt", "desc").limit(1).get(),
    ]);
    const lastStartedAt = last.docs[0]?.get("startedAt") as Timestamp | undefined;

    return {
      ...toAdminUserRow(id, snap.data(), auth, Date.now()),
      emailVerified: auth?.emailVerified ?? false,
      counts: {
        workouts: workouts.data().count,
        routines: routines.data().count,
        exercises: exercises.data().count,
      },
      lastWorkoutAt: lastStartedAt?.toMillis?.() ?? null,
    };
  });
}

// ── Subscription and AI ─────────────────────────────────────────────────────

const grantSchema = z.object({
  uid: uidSchema,
  days: z.number().int().min(1).max(3650),
  note: z.string().trim().max(100).nullable().default(null),
});

/** Grants Premium for N days, or extends an active subscription from its end (lib/subscription.ts). */
export async function grantPremium(idToken: string, input: z.input<typeof grantSchema>): Promise<AdminResult> {
  const result = await adminAction(idToken, grantSchema, input, async (adminUid, { uid, days, note }) => {
    const ref = users().doc(uid);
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
  });
  return result.ok ? { ok: true } : result;
}

/** Ends Premium now (status "canceled"); dates stay for history. */
export async function cancelPremium(idToken: string, uid: string): Promise<AdminResult> {
  const result = await adminAction(idToken, uidSchema, uid, async (adminUid, id) => {
    const ref = users().doc(id);
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new AdminActionError("NOT_FOUND");
      tx.update(ref, {
        subscribed: subscriptionForFirestore(cancelSubscription(parseSubscription(snap.get("subscribed")))),
      });
    });
    await logAdminAction({ adminUid, action: "subscription.cancel", targetUid: id });
  });
  return result.ok ? { ok: true } : result;
}

/** Clears today's premium AI counter (lib/server/ai/guard.ts). */
export async function resetAiDaily(idToken: string, uid: string): Promise<AdminResult> {
  const result = await adminAction(idToken, uidSchema, uid, async (adminUid, id) => {
    const ref = users().doc(id);
    if (!(await ref.get()).exists) throw new AdminActionError("NOT_FOUND");
    await ref.update({ aiUsage: FieldValue.delete() });
    await logAdminAction({ adminUid, action: "ai.resetDaily", targetUid: id });
  });
  return result.ok ? { ok: true } : result;
}

/** Gives a free user back the default number of free AI tries. */
export async function restoreFreeTries(idToken: string, uid: string): Promise<AdminResult> {
  const result = await adminAction(idToken, uidSchema, uid, async (adminUid, id) => {
    const ref = users().doc(id);
    if (!(await ref.get()).exists) throw new AdminActionError("NOT_FOUND");
    await ref.update({ "subscribed.freeAiTries": FREE_AI_TRIES });
    await logAdminAction({ adminUid, action: "ai.restoreFreeTries", targetUid: id, details: { tries: FREE_AI_TRIES } });
  });
  return result.ok ? { ok: true } : result;
}

// ── Access ──────────────────────────────────────────────────────────────────

const flagSchema = z.object({ uid: uidSchema, value: z.boolean() });

/** Grants or revokes the `admin` claim (same as `pnpm admin:set`). You can't revoke your own. */
export async function setAdmin(idToken: string, input: z.input<typeof flagSchema>): Promise<AdminResult> {
  const result = await adminAction(idToken, flagSchema, input, async (adminUid, { uid, value }) => {
    if (uid === adminUid) throw new AdminActionError("SELF_ACTION");
    const user = await adminAuth.getUser(uid);
    // setCustomUserClaims replaces all claims, so keep the others.
    const { admin: _previous, ...otherClaims } = user.customClaims ?? {};
    await adminAuth.setCustomUserClaims(uid, value ? { ...otherClaims, admin: true } : otherClaims);
    await users()
      .doc(uid)
      .set({ account: { role: value ? "admin" : null } }, { merge: true });
    await logAdminAction({ adminUid, action: value ? "access.grantAdmin" : "access.revokeAdmin", targetUid: uid });
  });
  return result.ok ? { ok: true } : result;
}

/** Blocks (or unblocks) sign-in. Blocking also ends the user's sessions. Not for your own account. */
export async function setDisabled(idToken: string, input: z.input<typeof flagSchema>): Promise<AdminResult> {
  const result = await adminAction(idToken, flagSchema, input, async (adminUid, { uid, value }) => {
    if (uid === adminUid) throw new AdminActionError("SELF_ACTION");
    await adminAuth.updateUser(uid, { disabled: value });
    if (value) await adminAuth.revokeRefreshTokens(uid);
    await users()
      .doc(uid)
      .set({ account: { disabled: value } }, { merge: true });
    await logAdminAction({ adminUid, action: value ? "access.disable" : "access.enable", targetUid: uid });
  });
  return result.ok ? { ok: true } : result;
}

/** Deletes the Auth user and all their data. Not for your own account (use Settings for that). */
export async function deleteUserAccount(idToken: string, uid: string): Promise<AdminResult> {
  const result = await adminAction(idToken, uidSchema, uid, async (adminUid, id) => {
    if (id === adminUid) throw new AdminActionError("SELF_ACTION");
    await deleteUserDataByUid(id);
    await adminAuth.deleteUser(id).catch((error: unknown) => {
      if (!isAuthNotFound(error)) throw error;
    });
    await logAdminAction({ adminUid, action: "account.delete", targetUid: id });
  });
  return result.ok ? { ok: true } : result;
}
