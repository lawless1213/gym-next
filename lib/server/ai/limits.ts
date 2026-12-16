import "server-only";
import { adminDb } from "@/lib/firebase/firebase-admin";
import { reportError } from "@/lib/monitoring";
import { DEFAULT_AI_LIMITS, parseAiLimits, type AiLimits } from "@/lib/config/aiLimits";

// AI limits from `config/ai` (lib/config/aiLimits.ts), cached per server instance for an hour so AI requests don't
// read Firestore each time. A change made on /admin/ai applies at once on the instance that saved it and within an
// hour everywhere else.

const TTL_MS = 60 * 60 * 1000;
const configDoc = () => adminDb.collection("config").doc("ai");

let cache: { limits: AiLimits; at: number } | null = null;

export async function getAiLimits(): Promise<AiLimits> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.limits;
  try {
    const snap = await configDoc().get();
    cache = { limits: parseAiLimits(snap.data()), at: Date.now() };
  } catch (error) {
    // Firestore unavailable: keep serving the last known limits (or the defaults) rather than failing AI requests.
    reportError(error, "getAiLimits failed");
    cache = { limits: cache?.limits ?? DEFAULT_AI_LIMITS, at: Date.now() };
  }
  return cache.limits;
}

/** Writes new limits and refreshes this instance's cache. Returns the limits that were in effect before. */
export async function writeAiLimits(limits: AiLimits, adminUid: string): Promise<AiLimits> {
  const previous = parseAiLimits((await configDoc().get()).data());
  await configDoc().set({ ...limits, updatedAt: new Date(), updatedBy: adminUid });
  cache = { limits, at: Date.now() };
  return previous;
}
