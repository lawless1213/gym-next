// Shapes and pure helpers of the admin "AI and limits" page (roadmap 5.4), built on the daily `aiStats/{day}`
// documents (lib/domain/aiStats.ts). No Firebase imports: used by lib/server/actions/admin/ai.ts, the UI and tests.
import { AI_REQUEST_TYPES, type AiRequestType } from "@/lib/domain/aiStats";

/** Days the page can show; the server always loads the longest range once. */
export const AI_RANGES = [7, 14, 30] as const;
export type AiRange = (typeof AI_RANGES)[number];
export const AI_MAX_RANGE = 30;
export const AI_TOP_USERS = 10;

export type AiTypeTotals = { ok: number; failed: number; limited: number; durationMs: number };

export type AiDay = {
  /** UTC day, YYYY-MM-DD. */
  day: string;
  ok: number;
  failed: number;
  /** Requests refused by a limit (no free tries / Premium daily limit). */
  limited: number;
  byType: Record<AiRequestType, AiTypeTotals>;
  /** Requests that ran (ok + failed), by the user's plan at the time. */
  byPlan: { free: number; premium: number };
  errors: Record<string, number>;
};

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const obj = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

const emptyTotals = (): AiTypeTotals => ({ ok: 0, failed: 0, limited: 0, durationMs: 0 });

/** One `aiStats` document (or none, for a quiet day) as a day of the chart. */
export function toAiDay(day: string, data: Record<string, unknown> | undefined): AiDay {
  const byTypeRaw = obj(data?.byType);
  const byType = Object.fromEntries(
    AI_REQUEST_TYPES.map((type) => {
      const t = obj(byTypeRaw[type]);
      return [type, { ok: num(t.ok), failed: num(t.failed), limited: num(t.limited), durationMs: num(t.durationMs) }];
    }),
  ) as Record<AiRequestType, AiTypeTotals>;
  const limitHits = obj(data?.limitHits);
  const byPlan = obj(data?.byPlan);
  return {
    day,
    ok: num(data?.ok),
    failed: num(data?.failed),
    limited: Object.values(limitHits).reduce<number>((sum, v) => sum + num(v), 0),
    byType,
    byPlan: { free: num(byPlan.free), premium: num(byPlan.premium) },
    errors: Object.fromEntries(Object.entries(obj(data?.errors)).map(([code, v]) => [code, num(v)])),
  };
}

/** The last `count` UTC days ending today, oldest first. */
export function lastDays(count: number, now: number = Date.now()): string[] {
  const today = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
  return Array.from({ length: count }, (_, i) =>
    new Date(today - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

export type AiTypeRow = {
  type: AiRequestType;
  requests: number;
  failed: number;
  limited: number;
  avgMs: number | null;
};

/** Totals per request type over some days; the average time counts requests that ran (ok + failed). */
export function totalsByType(days: AiDay[]): AiTypeRow[] {
  return AI_REQUEST_TYPES.map((type) => {
    const t = days.reduce((acc, d) => {
      const x = d.byType[type];
      return {
        ok: acc.ok + x.ok,
        failed: acc.failed + x.failed,
        limited: acc.limited + x.limited,
        durationMs: acc.durationMs + x.durationMs,
      };
    }, emptyTotals());
    const ran = t.ok + t.failed;
    return { type, requests: ran, failed: t.failed, limited: t.limited, avgMs: ran ? t.durationMs / ran : null };
  });
}

export type AiSummary = {
  requests: number;
  failed: number;
  errorRate: number | null;
  limited: number;
  avgMs: number | null;
};

export function summarize(days: AiDay[]): AiSummary {
  const rows = totalsByType(days);
  const requests = rows.reduce((s, r) => s + r.requests, 0);
  const failed = rows.reduce((s, r) => s + r.failed, 0);
  const duration = days.reduce((s, d) => s + AI_REQUEST_TYPES.reduce((x, t) => x + d.byType[t].durationMs, 0), 0);
  return {
    requests,
    failed,
    errorRate: requests ? failed / requests : null,
    limited: days.reduce((s, d) => s + d.limited, 0),
    avgMs: requests ? duration / requests : null,
  };
}

/** Uids by requests that day, most first (ties by uid), at most `limit`. */
export function topUserIds(users: unknown, limit: number = AI_TOP_USERS): { uid: string; requests: number }[] {
  return Object.entries(obj(users))
    .map(([uid, v]) => ({ uid, requests: num(v) }))
    .filter((u) => u.requests > 0)
    .sort((a, b) => b.requests - a.requests || a.uid.localeCompare(b.uid))
    .slice(0, limit);
}

export type AiTopUser = {
  uid: string;
  email: string | null;
  /** Requests that ran today (from aiStats). */
  requests: number;
  premium: boolean;
  /** Premium: requests counted against today's limit; free: tries left. */
  used: number;
  limit: number;
  /** Premium at the daily limit, or no free tries left. */
  atLimit: boolean;
};

export type AdminAiStats = { days: AiDay[]; topUsers: AiTopUser[] };
