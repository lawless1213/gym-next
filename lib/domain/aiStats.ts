// Daily AI usage statistics (roadmap 5.4): one document per UTC day, `aiStats/{YYYY-MM-DD}`, written by the AI guard
// after each request with atomic increments. Counts and uids only: no prompts, answers or personal data.
// Pure helpers, so the guard and (later) the admin page share one shape, and tests can cover it.
import type { AiErrorCode } from "@/lib/errors/ai";

export const AI_REQUEST_TYPES = ["routine", "schedule", "exercise", "chat"] as const;
export type AiRequestType = (typeof AI_REQUEST_TYPES)[number];

/** What happened to one AI request, as the guard sees it. */
export type AiStatsEvent =
  | {
      /** The request ran: a try was reserved, then the model answered (`ok`) or the try was refunded (`failed`). */
      kind: "ran";
      type: AiRequestType;
      plan: "free" | "premium";
      uid: string;
      ok: boolean;
      /** Failure code when `ok` is false. */
      error?: AiErrorCode;
      durationMs: number;
    }
  | {
      /** The request was refused before running: no free tries left, or the Premium daily limit. */
      kind: "limit";
      type: AiRequestType;
      error: Extract<AiErrorCode, "NO_FREE_TRIES" | "AI_DAILY_LIMIT">;
    };

/**
 * Field increments for one event, as nested objects (so a merge-`set` creates the day's document on first use):
 *
 *   ran:   ok | failed, byType.<type>.{ok|failed, durationMs}, byPlan.<plan>, errors.<code>, users.<uid>
 *   limit: limitHits.<code>, byType.<type>.limited
 */
export function aiStatsIncrements(event: AiStatsEvent): Record<string, unknown> {
  if (event.kind === "limit") {
    return { limitHits: { [event.error]: 1 }, byType: { [event.type]: { limited: 1 } } };
  }
  const outcome = event.ok ? "ok" : "failed";
  const durationMs = Math.max(0, Math.round(event.durationMs));
  return {
    [outcome]: 1,
    byType: { [event.type]: { [outcome]: 1, durationMs } },
    byPlan: { [event.plan]: 1 },
    ...(event.ok ? {} : { errors: { [event.error ?? "AI_FAILED"]: 1 } }),
    users: { [event.uid]: 1 },
  };
}

/** Replaces every number leaf with `wrap(n)` (the server passes FieldValue.increment). */
export function mapLeaves<T>(value: Record<string, unknown>, wrap: (n: number) => T): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [
      key,
      typeof v === "number" ? wrap(v) : mapLeaves(v as Record<string, unknown>, wrap),
    ]),
  );
}

/** UTC day key, the same day boundary as the Premium daily limit. */
export const aiStatsDay = (date: Date = new Date()) => date.toISOString().slice(0, 10);
