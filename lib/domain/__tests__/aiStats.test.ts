import { describe, expect, it } from "vitest";
import { aiStatsDay, aiStatsIncrements, mapLeaves } from "../aiStats";

describe("aiStatsIncrements", () => {
  it("counts a successful request by type, plan and user, with its duration", () => {
    expect(
      aiStatsIncrements({ kind: "ran", type: "routine", plan: "premium", uid: "u1", ok: true, durationMs: 6200.4 }),
    ).toEqual({
      ok: 1,
      byType: { routine: { ok: 1, durationMs: 6200 } },
      byPlan: { premium: 1 },
      users: { u1: 1 },
    });
  });

  it("counts a failed request with its error code (AI_FAILED when none is given)", () => {
    expect(
      aiStatsIncrements({
        kind: "ran",
        type: "chat",
        plan: "free",
        uid: "u2",
        ok: false,
        error: "AI_INVALID_RESPONSE",
        durationMs: -5,
      }),
    ).toEqual({
      failed: 1,
      byType: { chat: { failed: 1, durationMs: 0 } },
      byPlan: { free: 1 },
      errors: { AI_INVALID_RESPONSE: 1 },
      users: { u2: 1 },
    });
    expect(
      aiStatsIncrements({ kind: "ran", type: "chat", plan: "free", uid: "u2", ok: false, durationMs: 1 }).errors,
    ).toEqual({ AI_FAILED: 1 });
  });

  it("counts limit hits without a user or a duration", () => {
    expect(aiStatsIncrements({ kind: "limit", type: "schedule", error: "AI_DAILY_LIMIT" })).toEqual({
      limitHits: { AI_DAILY_LIMIT: 1 },
      byType: { schedule: { limited: 1 } },
    });
  });
});

describe("helpers", () => {
  it("wraps every number leaf", () => {
    expect(mapLeaves({ a: 1, b: { c: 2, d: { e: 3 } } }, (n) => `+${n}`)).toEqual({
      a: "+1",
      b: { c: "+2", d: { e: "+3" } },
    });
  });

  it("uses the UTC day", () => {
    expect(aiStatsDay(new Date("2026-12-15T23:30:00+02:00"))).toBe("2026-12-15");
    expect(aiStatsDay(new Date("2026-12-16T01:30:00+02:00"))).toBe("2026-12-15");
  });
});
