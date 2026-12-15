"use server";

import { z } from "zod";
import type { DocumentSnapshot, Query, Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { AdminActionError, adminAction } from "@/lib/server/admin/action";
import { setAdminRights } from "@/lib/server/admin/access";
import { logAdminAction } from "@/lib/server/admin/log";
import {
  ADMIN_LOG_PAGE_SIZE,
  ADMIN_LOG_TYPES,
  isKnownAction,
  parseUserFilter,
  toGrantedBy,
  toLogDetails,
  type AdminListRow,
  type AdminLogEntry,
  type AdminLogTarget,
} from "@/lib/admin/admins";
import type { AdminResult } from "@/lib/errors/admin";

// Admin "Admins" section (roadmap 5.5): who has the `admin` claim, granting / revoking it, and the audit log.
// Every action: adminAction (requireAdmin → zod) → Admin SDK; changes go to the audit log too.

const usersCol = () => adminDb.collection("users");
const logCol = () => adminDb.collection("adminLog");
const uidSchema = z.string().trim().min(1).max(128);

function millis(value: unknown): number | null {
  return value && typeof (value as Timestamp).toMillis === "function" ? (value as Timestamp).toMillis() : null;
}

/** Emails for uids (Auth, 100 per call); deleted users are simply missing from the map. */
async function emailsOf(uids: Iterable<string>): Promise<Map<string, string | null>> {
  const unique = [...new Set(uids)].filter(Boolean);
  const map = new Map<string, string | null>();
  for (let i = 0; i < unique.length; i += 100) {
    const { users } = await adminAuth.getUsers(unique.slice(i, i + 100).map((uid) => ({ uid })));
    for (const u of users) map.set(u.uid, u.email ?? null);
  }
  return map;
}

/** Accounts with `account.role == "admin"`, checked against the claim in Auth. Oldest grant first. */
export async function listAdmins(idToken: string): Promise<AdminResult<AdminListRow[]>> {
  return adminAction(idToken, z.undefined(), undefined, async () => {
    const snap = await usersCol().where("account.role", "==", "admin").get();
    const uids = snap.docs.map((d) => d.id);
    const grantors = snap.docs
      .map((d) => d.get("account.adminGrantedBy"))
      .filter((v): v is string => typeof v === "string");
    const { users } = uids.length ? await adminAuth.getUsers(uids.map((uid) => ({ uid }))) : { users: [] };
    const auth = new Map(users.map((u) => [u.uid, u]));
    const emails = await emailsOf(grantors.filter((g) => g !== "script"));
    for (const u of users) emails.set(u.uid, u.email ?? null);

    return snap.docs
      .map((d): AdminListRow => {
        const user = auth.get(d.id);
        return {
          uid: d.id,
          email: user?.email ?? (d.get("account.email") as string | null) ?? null,
          displayName: user?.displayName ?? null,
          since: millis(d.get("account.adminSince")),
          grantedBy: toGrantedBy(d.get("account.adminGrantedBy"), emails),
          hasClaim: user?.customClaims?.admin === true,
        };
      })
      .sort((a, b) => (a.since ?? 0) - (b.since ?? 0) || (a.email ?? "").localeCompare(b.email ?? ""));
  });
}

const emailSchema = z.object({ email: z.string().trim().toLowerCase().email().max(320) });

/** Grants admin rights to an existing account, found by email. */
export async function grantAdminByEmail(idToken: string, input: z.input<typeof emailSchema>): Promise<AdminResult> {
  const result = await adminAction(idToken, emailSchema, input, async (adminUid, { email }) => {
    const user = await adminAuth.getUserByEmail(email); // auth/user-not-found → NOT_FOUND
    if (user.uid === adminUid) throw new AdminActionError("SELF_ACTION");
    await setAdminRights(adminUid, user.uid, true);
    await logAdminAction({ adminUid, action: "access.grantAdmin", targetUid: user.uid });
  });
  return result.ok ? { ok: true } : result;
}

/** Takes admin rights away and signs the user out (see setAdminRights). Not for your own account. */
export async function revokeAdmin(idToken: string, uid: string): Promise<AdminResult> {
  const result = await adminAction(idToken, uidSchema, uid, async (adminUid, id) => {
    if (id === adminUid) throw new AdminActionError("SELF_ACTION");
    await setAdminRights(adminUid, id, false);
    await logAdminAction({ adminUid, action: "access.revokeAdmin", targetUid: id });
  });
  return result.ok ? { ok: true } : result;
}

const logSchema = z.object({
  type: z.enum(ADMIN_LOG_TYPES).nullable().default(null),
  adminUid: uidSchema.nullable().default(null),
  /** Email or uid of the user the actions were about. */
  user: z.string().max(320).default(""),
  /** Id of the last entry of the previous page. */
  cursor: z.string().max(128).nullable().default(null),
});

export type AdminLogPage = { entries: AdminLogEntry[]; nextCursor: string | null };

/**
 * One page of the audit log, newest first, filtered by type, admin and/or user. Each filter is an equality on an
 * indexed field (firestore.indexes.json: `type`, `adminUid`, `targetUid` with `createdAt`), which Firestore can merge
 * when several are set. Entries written before `type` existed only show up with no type filter.
 */
export async function listAdminLog(
  idToken: string,
  input: z.input<typeof logSchema>,
): Promise<AdminResult<AdminLogPage>> {
  return adminAction(idToken, logSchema, input, async (_adminUid, { type, adminUid, user, cursor }) => {
    let ref: Query = logCol();
    if (type) ref = ref.where("type", "==", type);
    if (adminUid) ref = ref.where("adminUid", "==", adminUid);
    const userFilter = parseUserFilter(user);
    if (user.trim() && !userFilter) throw new AdminActionError("INVALID_INPUT");
    if (userFilter) {
      const uid = "uid" in userFilter ? userFilter.uid : (await adminAuth.getUserByEmail(userFilter.email)).uid;
      ref = ref.where("targetUid", "==", uid);
    }
    ref = ref.orderBy("createdAt", "desc");
    if (cursor) {
      const last = await logCol().doc(cursor).get();
      if (last.exists) ref = ref.startAfter(last);
    }
    let docs: DocumentSnapshot[] = (await ref.limit(ADMIN_LOG_PAGE_SIZE + 1).get()).docs;
    const more = docs.length > ADMIN_LOG_PAGE_SIZE;
    docs = docs.slice(0, ADMIN_LOG_PAGE_SIZE);

    // Readable names: emails for admins and target users, names for exercises.
    const emails = await emailsOf(docs.flatMap((d) => [d.get("adminUid"), d.get("targetUid")]).filter(Boolean));
    const exerciseIds = [...new Set(docs.map((d) => d.get("targetExerciseId")).filter(Boolean))] as string[];
    const exercises = exerciseIds.length
      ? await adminDb.getAll(...exerciseIds.map((id) => adminDb.collection("exercises").doc(id)))
      : [];
    const exerciseNames = new Map(
      exercises.map((e) => {
        const name = e.get("name") as unknown;
        const text = typeof name === "string" ? name : ((name as { uk?: string; en?: string } | undefined)?.uk ?? null);
        return [e.id, e.exists ? text || null : null];
      }),
    );

    const entries = docs.map((d): AdminLogEntry => {
      const action = String(d.get("action") ?? "");
      const targetUid = d.get("targetUid") as string | undefined;
      const exerciseId = d.get("targetExerciseId") as string | undefined;
      const target: AdminLogTarget = targetUid
        ? { kind: "user", uid: targetUid, email: emails.get(targetUid) ?? null }
        : exerciseId
          ? { kind: "exercise", id: exerciseId, name: exerciseNames.get(exerciseId) ?? null }
          : null;
      const adminUidValue = String(d.get("adminUid") ?? "");
      return {
        id: d.id,
        createdAt: millis(d.get("createdAt")),
        adminUid: adminUidValue,
        adminEmail: emails.get(adminUidValue) ?? null,
        action,
        known: isKnownAction(action),
        target,
        details: toLogDetails(d.get("details")),
      };
    });
    return { entries, nextCursor: more ? (docs.at(-1)?.id ?? null) : null };
  });
}
