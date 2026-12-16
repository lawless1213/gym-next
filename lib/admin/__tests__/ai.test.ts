import { describe, expect, it } from "vitest";
import { lastDays, summarize, toAiDay, topUserIds, totalsByType } from "../ai";

describe("toAiDay", () => {
  it("reads a stats document and fills missing parts with zeros", () => {
    const day = toAiDay("2026-12-15", {
      ok: 5,
      failed: 1,
      byType: { routine: { ok: 3, failed: 1, durationMs: 24000 }, chat: { ok: 2, durationMs: 4000, limited: 2 } },
      limitHits: { NO_FREE_TRIES: 1, AI_DAILY_LIMIT: 1 },
      errors: { AI_INVALID_RESPONSE: 1 },
      byPlan: { premium: 6 },
    });
    expect(day.byPlan).toEqual({ free: 0, premium: 6 });
    expect(day).toMatchObject({ ok: 5, failed: 1, limited: 2, errors: { AI_INVALID_RESPONSE: 1 } });
    expect(day.byType.routine).toEqual({ ok: 3, failed: 1, limited: 0, durationMs: 24000 });
    expect(day.byType.schedule).toEqual({ ok: 0, failed: 0, limited: 0, durationMs: 0 });
  });

  it("treats a missing document as an empty day", () => {
    expect(toAiDay("2026-12-14", undefined)).toMatchObject({ ok: 0, failed: 0, limited: 0, errors: {} });
  });
});

describe("aggregation", () => {
  const days = [
    toAiDay("2026-12-14", { byType: { routine: { ok: 2, durationMs: 10000 } }, ok: 2 }),
    toAiDay("2026-12-15", {
      byType: { routine: { ok: 1, failed: 1, durationMs: 8000 }, chat: { limited: 3 } },
      ok: 1,
      failed: 1,
      limitHits: { NO_FREE_TRIES: 3 },
    }),
  ];

  it("totals per type with the average time of requests that ran", () => {
    const rows = totalsByType(days);
    expect(rows.find((r) => r.type === "routine")).toEqual({
      type: "routine",
      requests: 4,
      failed: 1,
      limited: 0,
      avgMs: 4500,
    });
    expect(rows.find((r) => r.type === "chat")).toEqual({
      type: "chat",
      requests: 0,
      failed: 0,
      limited: 3,
      avgMs: null,
    });
  });

  it("summarises error rate, limit hits and average time", () => {
    expect(summarize(days)).toEqual({ requests: 4, failed: 1, errorRate: 0.25, limited: 3, avgMs: 4500 });
    expect(summarize([toAiDay("2026-12-13", undefined)])).toEqual({
      requests: 0,
      failed: 0,
      errorRate: null,
      limited: 0,
      avgMs: null,
    });
  });
});

describe("helpers", () => {
  it("lists the last N UTC days, oldest first", () => {
    expect(lastDays(3, Date.UTC(2026, 11, 1, 1))).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
  });

  it("picks the most active users", () => {
    expect(topUserIds({ a: 2, b: 7, c: 7, d: 0, e: "x" }, 2)).toEqual([
      { uid: "b", requests: 7 },
      { uid: "c", requests: 7 },
    ]);
    expect(topUserIds(undefined)).toEqual([]);
  });
});
