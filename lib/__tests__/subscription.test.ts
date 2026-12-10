import { describe, expect, it } from "vitest";
import {
  cancelSubscription,
  DEFAULT_SUBSCRIPTION,
  grantManualPremium,
  isSubscriptionActive,
  parseSubscription,
  toUserSubscription,
} from "../subscription";

const NOW = Date.UTC(2026, 9, 15);
const DAY = 24 * 60 * 60 * 1000;

describe("parseSubscription", () => {
  it("missing data -> no plan, no free tries", () => {
    expect(parseSubscription(undefined)).toEqual({
      plan: null,
      status: "none",
      expiresAt: null,
      freeAiTries: 0,
      source: null,
      note: null,
    });
  });

  it("normalizes hand-edited values and Timestamps", () => {
    const ts = { toMillis: () => NOW + DAY };
    expect(parseSubscription({ plan: " Yearly", status: "active ", expiresAt: ts, freeAiTries: 3 })).toEqual({
      plan: "yearly",
      status: "active",
      expiresAt: NOW + DAY,
      freeAiTries: 3,
      source: null,
      note: null,
    });
  });

  it("junk falls back to safe defaults", () => {
    expect(parseSubscription({ plan: "gold", status: 1, expiresAt: "", freeAiTries: -5 })).toEqual({
      plan: null,
      status: "none",
      expiresAt: null,
      freeAiTries: 0,
      source: null,
      note: null,
    });
  });
});

describe("isSubscriptionActive", () => {
  const base = { freeAiTries: 0, source: null, note: null } as const;

  it("lifetime is active without expiry", () => {
    expect(isSubscriptionActive({ ...base, plan: "lifetime", status: "active", expiresAt: null }, NOW)).toBe(true);
  });

  it("monthly/yearly need a future expiresAt", () => {
    expect(isSubscriptionActive({ ...base, plan: "monthly", status: "active", expiresAt: NOW + DAY }, NOW)).toBe(true);
    expect(isSubscriptionActive({ ...base, plan: "monthly", status: "active", expiresAt: NOW - 1 }, NOW)).toBe(false);
    expect(isSubscriptionActive({ ...base, plan: "yearly", status: "active", expiresAt: null }, NOW)).toBe(false);
  });

  it("trialing counts as active, canceled/past_due/none do not", () => {
    expect(isSubscriptionActive({ ...base, plan: "yearly", status: "trialing", expiresAt: NOW + DAY }, NOW)).toBe(true);
    for (const status of ["canceled", "past_due", "none"] as const) {
      expect(isSubscriptionActive({ ...base, plan: "yearly", status, expiresAt: NOW + DAY }, NOW)).toBe(false);
    }
  });

  it("no plan is never active", () => {
    expect(isSubscriptionActive({ ...base, plan: null, status: "active", expiresAt: NOW + DAY }, NOW)).toBe(false);
  });
});

describe("toUserSubscription", () => {
  it("adds isActive computed by the same rule", () => {
    expect(toUserSubscription({ plan: "lifetime", status: "active" }, NOW).isActive).toBe(true);
    expect(toUserSubscription({ type: "lifetime" }, NOW).isActive).toBe(false); // legacy shape is not trusted
  });
});

describe("grantManualPremium", () => {
  const free = { ...DEFAULT_SUBSCRIPTION, freeAiTries: 2 };

  it("starts now for a user without an active subscription and keeps free tries", () => {
    expect(grantManualPremium(free, { days: 30, note: "tester", now: NOW })).toEqual({
      plan: "monthly",
      status: "active",
      expiresAt: NOW + 30 * DAY,
      freeAiTries: 2,
      source: "manual",
      note: "tester",
    });
  });

  it("extends an active subscription from its end", () => {
    const active = { ...free, plan: "yearly" as const, status: "active" as const, expiresAt: NOW + 5 * DAY };
    const next = grantManualPremium(active, { days: 30, note: null, now: NOW });
    expect(next.expiresAt).toBe(NOW + 35 * DAY);
    expect(next.plan).toBe("yearly");
  });

  it("an expired or canceled subscription starts again from now", () => {
    const expired = { ...free, plan: "monthly" as const, status: "active" as const, expiresAt: NOW - DAY };
    expect(grantManualPremium(expired, { days: 7, note: null, now: NOW }).expiresAt).toBe(NOW + 7 * DAY);
    const canceled = { ...expired, status: "canceled" as const, expiresAt: NOW + 10 * DAY };
    expect(grantManualPremium(canceled, { days: 7, note: null, now: NOW }).expiresAt).toBe(NOW + 7 * DAY);
  });

  it("leaves an active lifetime plan as it is", () => {
    const lifetime = { ...free, plan: "lifetime" as const, status: "active" as const, expiresAt: null };
    const next = grantManualPremium(lifetime, { days: 30, note: "gift", now: NOW });
    expect(next.plan).toBe("lifetime");
    expect(next.expiresAt).toBeNull();
    expect(isSubscriptionActive(next, NOW)).toBe(true);
  });
});

describe("cancelSubscription", () => {
  it("ends access but keeps the dates", () => {
    const active = grantManualPremium(DEFAULT_SUBSCRIPTION, { days: 30, note: null, now: NOW });
    const canceled = cancelSubscription(active);
    expect(isSubscriptionActive(canceled, NOW)).toBe(false);
    expect(canceled.expiresAt).toBe(active.expiresAt);
  });
});
