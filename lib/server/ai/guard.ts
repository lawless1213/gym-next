import "server-only";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";
import { isSubscriptionActive, parseSubscription } from "@/lib/subscription";
import { FieldValue } from "firebase-admin/firestore";
import { reportError } from "@/lib/monitoring";
import type { AiErrorCode, AiFailure } from "@/lib/errors/ai";
import { after } from "next/server";
import { aiStatsDay, aiStatsIncrements, mapLeaves, type AiRequestType, type AiStatsEvent } from "@/lib/domain/aiStats";

import { getAiLimits } from "@/lib/server/ai/limits";

/** `users/{uid}.aiUsage` — server-only (see firestore.rules). */
type AiUsage = { day: string; count: number };

type Reservation = { userId: string; kind: "free" } | { userId: string; kind: "premium"; day: string };

type ReserveResult =
  { ok: true; reservation: Reservation; freeAiTries: number } | { ok: false; error: AiErrorCode; freeAiTries: number };

const utcDay = (date = new Date()) => date.toISOString().slice(0, 10);

class GuardError extends Error {
  constructor(
    public code: Extract<AiErrorCode, "NO_FREE_TRIES" | "AI_DAILY_LIMIT">,
    public freeAiTries: number,
  ) {
    super(code);
  }
}

/**
 * Atomically reserves one AI request: decrements free tries for free users,
 * increments the daily counter for premium users. Undo with `refundAiTry`.
 */
async function reserveAiTry(idToken: string): Promise<ReserveResult> {
  let userId: string;
  try {
    userId = (await adminAuth.verifyIdToken(idToken)).uid;
  } catch {
    return { ok: false, error: "INVALID_SESSION", freeAiTries: 0 };
  }

  const userRef = adminDb.collection("users").doc(userId);
  // Read before the transaction: cached, so usually no Firestore read at all.
  const { premiumDaily } = await getAiLimits();

  try {
    return await adminDb.runTransaction(async (tx): Promise<ReserveResult> => {
      const snap = await tx.get(userRef);
      const subscribed = parseSubscription(snap.data()?.subscribed);

      if (isSubscriptionActive(subscribed)) {
        const day = utcDay();
        const usage = snap.data()?.aiUsage as AiUsage | undefined;
        const count = usage?.day === day ? usage.count : 0;
        if (count >= premiumDaily) throw new GuardError("AI_DAILY_LIMIT", subscribed.freeAiTries);

        tx.update(userRef, { aiUsage: { day, count: count + 1 } });
        return { ok: true, reservation: { userId, kind: "premium", day }, freeAiTries: subscribed.freeAiTries };
      }

      if (subscribed.freeAiTries <= 0) throw new GuardError("NO_FREE_TRIES", 0);

      tx.update(userRef, { "subscribed.freeAiTries": FieldValue.increment(-1) });
      return { ok: true, reservation: { userId, kind: "free" }, freeAiTries: subscribed.freeAiTries - 1 };
    });
  } catch (err) {
    if (err instanceof GuardError) return { ok: false, error: err.code, freeAiTries: err.freeAiTries };
    throw err;
  }
}

/** Gives back a reserved try when the AI call failed. Never throws. */
async function refundAiTry(reservation: Reservation): Promise<void> {
  const userRef = adminDb.collection("users").doc(reservation.userId);
  try {
    if (reservation.kind === "free") {
      await userRef.update({ "subscribed.freeAiTries": FieldValue.increment(1) });
      return;
    }
    await adminDb.runTransaction(async (tx) => {
      const usage = (await tx.get(userRef)).data()?.aiUsage as AiUsage | undefined;
      if (usage?.day === reservation.day && usage.count > 0) {
        tx.update(userRef, { aiUsage: { day: usage.day, count: usage.count - 1 } });
      }
    });
  } catch (error) {
    reportError(error, "refundAiTry failed", { kind: reservation.kind });
  }
}

type Failure = AiFailure;

/**
 * Adds one request to today's `aiStats/{day}` (lib/domain/aiStats.ts). Runs after the response is sent (`after`), so
 * it adds no latency, and never throws: statistics must not break an AI request.
 */
function recordAiStats(event: AiStatsEvent) {
  after(async () => {
    try {
      const increments = mapLeaves(aiStatsIncrements(event), (n) => FieldValue.increment(n));
      await adminDb
        .collection("aiStats")
        .doc(aiStatsDay())
        .set({ ...increments, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    } catch (error) {
      reportError(error, "recordAiStats failed", { type: event.type, kind: event.kind });
    }
  });
}

/**
 * Runs an AI action under the try/limit policy:
 * reserve → run → refund if the run failed or threw. Always returns current `freeAiTries`.
 * Validate input BEFORE calling this so invalid requests are never charged.
 * `type` labels the request in the daily AI statistics.
 */
export async function withAiTry<T extends { success: true } | Failure>(
  idToken: string,
  type: AiRequestType,
  run: (userId: string) => Promise<T>,
): Promise<(T | Failure) & { freeAiTries: number }> {
  const reserved = await reserveAiTry(idToken);
  if (!reserved.ok) {
    if (reserved.error === "NO_FREE_TRIES" || reserved.error === "AI_DAILY_LIMIT") {
      recordAiStats({ kind: "limit", type, error: reserved.error });
    }
    return { success: false, error: reserved.error, freeAiTries: reserved.freeAiTries };
  }

  const { reservation } = reserved;
  const refundedTries = reservation.kind === "free" ? reserved.freeAiTries + 1 : reserved.freeAiTries;
  const started = Date.now();
  const ran = (ok: boolean, error?: AiErrorCode) =>
    recordAiStats({
      kind: "ran",
      type,
      plan: reservation.kind,
      uid: reservation.userId,
      ok,
      error,
      durationMs: Date.now() - started,
    });

  try {
    const result = await run(reservation.userId);
    if (!result.success) {
      ran(false, result.error);
      await refundAiTry(reservation);
      return { ...result, freeAiTries: refundedTries };
    }
    ran(true);
    return { ...result, freeAiTries: reserved.freeAiTries };
  } catch (error) {
    reportError(error, "AI action failed");
    ran(false, "AI_FAILED");
    await refundAiTry(reservation);
    return { success: false, error: "AI_FAILED", freeAiTries: refundedTries };
  }
}
