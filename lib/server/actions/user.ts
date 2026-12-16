"use server";

import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { DEFAULT_SUBSCRIPTION } from "@/lib/subscription";
import { getAiLimits } from "@/lib/server/ai/limits";
import { accountIndexFrom } from "@/lib/userAccount";
import { deleteUserDataByUid } from "@/lib/server/data/userData";

export type InitUserDocResult = { ok: true; created: boolean } | { ok: false; error: "INVALID_SESSION" };

/**
 * Creates `users/{uid}` on the server after sign-in. Idempotent: safe to call on every login.
 * The client never writes `subscribed` — it is initialised here with the Admin SDK.
 */
export async function initUserDoc(idToken: string): Promise<InitUserDocResult> {
  let uid: string;
  let name: string | undefined;
  let picture: string | undefined;
  let account: ReturnType<typeof accountIndexFrom>;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    uid = decoded.uid;
    name = typeof decoded.name === "string" ? decoded.name : undefined;
    picture = decoded.picture;
    // A disabled account can't get a token, so `disabled` is always false here.
    account = accountIndexFrom({ email: decoded.email, admin: decoded.admin });
  } catch {
    return { ok: false, error: "INVALID_SESSION" };
  }

  const userRef = adminDb.collection("users").doc(uid);

  // New accounts start with the free tries set on /admin/ai (config/ai), not just the default in code.
  const { freeTries } = await getAiLimits();
  const initialSubscription = { ...DEFAULT_SUBSCRIPTION, freeAiTries: freeTries };
  const created = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);

    if (!snap.exists) {
      tx.set(userRef, {
        displayName: name ?? "",
        avatarUrl: picture ?? "",
        createdAt: FieldValue.serverTimestamp(),
        subscribed: initialSubscription,
        account,
      });
      return true;
    }

    // Keep the admin search index in sync with Auth (email changes, admin claim set by `pnpm admin:set`).
    // `account.disabled` is left alone: only admin actions change it.
    const updates: Record<string, unknown> = {
      "account.email": account.email,
      "account.emailLower": account.emailLower,
      "account.role": account.role,
    };
    if (snap.get("account.disabled") == null) updates["account.disabled"] = false;
    // Doc exists (e.g. created by an older client) but has no subscription — initialise it.
    if (snap.get("subscribed") == null) updates.subscribed = initialSubscription;
    // Older docs without createdAt would drop out of the admin list (it is ordered by createdAt).
    if (snap.get("createdAt") == null) updates.createdAt = FieldValue.serverTimestamp();
    tx.update(userRef, updates);
    return false;
  });

  return { ok: true, created };
}

export type DeleteUserDataResult = { ok: true } | { ok: false; error: "INVALID_SESSION" | "REAUTH_REQUIRED" };

/** Max age of the last sign-in for destructive actions (mirrors Firebase's "recent login"). */
const RECENT_LOGIN_SECONDS = 5 * 60;

/**
 * Deletes all Firestore data (users/{uid} with every subcollection) and Storage files of the user.
 * The client then deletes the Auth user itself. Requires a recent sign-in.
 */
export async function deleteUserData(idToken: string): Promise<DeleteUserDataResult> {
  let uid: string;
  let authTime: number;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    uid = decoded.uid;
    authTime = decoded.auth_time;
  } catch {
    return { ok: false, error: "INVALID_SESSION" };
  }

  if (Date.now() / 1000 - authTime > RECENT_LOGIN_SECONDS) {
    return { ok: false, error: "REAUTH_REQUIRED" };
  }

  await deleteUserDataByUid(uid);
  return { ok: true };
}
