import { describe, expect, it } from "vitest";
import {
  matchesSubscriptionFilter,
  monthStartUtc,
  sortSubscriptions,
  subscriptionStats,
  toSubscriptionRow,
} from "../subscriptions";

const NOW = Date.UTC(2026, 11, 15, 12);
const DAY = 24 * 60 * 60 * 1000;
const sub = (o: Record<string, unknown>) => ({
  plan: "monthly",
  status: "active",
  expiresAt: NOW + 20 * DAY,
  freeAiTries: 0,
  source: "manual",
  note: "tester",
  ...o,
});

describe("toSubscriptionRow", () => {
  it("skips users who never had a plan", () => {
    expect(toSubscriptionRow("u", null, { plan: null, status: "none" }, NOW)).toBeNull();
    expect(toSubscriptionRow("u", null, undefined, NOW)).toBeNull();
  });

  it("sorts users into active, ending within 7 days and ended", () => {
    expect(toSubscriptionRow("a", "a@x.io", sub({}), NOW)?.state).toBe("active");
    expect(toSubscriptionRow("b", null, sub({ expiresAt: NOW + 7 * DAY }), NOW)?.state).toBe("expiring");
    expect(toSubscriptionRow("c", null, sub({ expiresAt: NOW - DAY }), NOW)?.state).toBe("expired");
    expect(toSubscriptionRow("d", null, sub({ status: "canceled" }), NOW)?.state).toBe("expired");
    expect(toSubscriptionRow("e", null, sub({ plan: "lifetime", expiresAt: null }), NOW)).toMatchObject({
      state: "active",
      expiresAt: null,
    });
  });
});

describe("list helpers", () => {
  const rows = [
    toSubscriptionRow("life", "life@x.io", sub({ plan: "lifetime", expiresAt: null }), NOW)!,
    toSubscriptionRow("soon", "soon@x.io", sub({ expiresAt: NOW + 2 * DAY }), NOW)!,
    toSubscriptionRow("later", "later@x.io", sub({ expiresAt: NOW + 40 * DAY }), NOW)!,
    toSubscriptionRow("old", "old@x.io", sub({ expiresAt: NOW - 60 * DAY }), NOW)!,
    toSubscriptionRow("recent", "recent@x.io", sub({ expiresAt: NOW - 3 * DAY }), NOW)!,
  ];

  it("sorts current ones by nearest end (no end last), then ended ones newest first", () => {
    expect(sortSubscriptions(rows).map((r) => r.uid)).toEqual(["soon", "later", "life", "recent", "old"]);
  });

  it("filters: active includes ending soon; search by email or uid", () => {
    const ids = (f: Parameters<typeof matchesSubscriptionFilter>[1], q = "") =>
      rows.filter((r) => matchesSubscriptionFilter(r, f, q)).map((r) => r.uid);
    expect(ids("active")).toEqual(["life", "soon", "later"]);
    expect(ids("expiring")).toEqual(["soon"]);
    expect(ids("expired")).toEqual(["old", "recent"]);
    expect(ids("all", "LATER@")).toEqual(["later"]);
    expect(ids("all", "old")).toEqual(["old"]);
  });

  it("counts active, ending soon and ended in the last 30 days", () => {
    expect(subscriptionStats(rows, NOW)).toEqual({ active: 3, expiring: 1, recentlyExpired: 1 });
  });

  it("month start is UTC midnight of the 1st", () => {
    expect(monthStartUtc(NOW)).toBe(Date.UTC(2026, 11, 1));
  });
});
