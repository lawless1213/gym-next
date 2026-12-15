import { describe, expect, it } from "vitest";
import { matchesFilter, toAdminUserRow, utcDay } from "../users";

const NOW = Date.UTC(2026, 11, 10, 12);
const DAY = 24 * 60 * 60 * 1000;

const doc = {
  displayName: "Doc name",
  createdAt: { toMillis: () => NOW - 30 * DAY },
  subscribed: { plan: "monthly", status: "active", expiresAt: NOW + 3 * DAY, freeAiTries: 0, source: "manual" },
  aiUsage: { day: utcDay(NOW), count: 12 },
  account: { email: "old@example.com", role: "admin", disabled: false },
};

const auth = {
  email: "max@example.com",
  displayName: "Max",
  disabled: false,
  customClaims: { admin: true },
  providerData: [{ providerId: "google.com" }],
  metadata: {
    creationTime: new Date(NOW - 40 * DAY).toUTCString(),
    lastSignInTime: new Date(NOW - 2 * DAY).toUTCString(),
    lastRefreshTime: new Date(NOW - 60_000).toISOString(),
  },
};

describe("toAdminUserRow", () => {
  it("takes identity and access from Auth, subscription and AI usage from the doc", () => {
    const row = toAdminUserRow("u1", doc, auth, NOW);
    expect(row).toMatchObject({
      uid: "u1",
      email: "max@example.com",
      displayName: "Max",
      providers: ["google.com"],
      isAdmin: true,
      disabled: false,
      aiToday: 12,
    });
    expect(row.createdAt).toBe(Date.parse(auth.metadata.creationTime));
    expect(row.lastActiveAt).toBe(NOW - 60_000);
    expect(row.subscription.isActive).toBe(true);
    expect(row.subscription.source).toBe("manual");
    expect(row.endsSoon).toBe(false);
  });

  it("flags active Premium that ends within 3 days", () => {
    const soon = { ...doc, subscribed: { ...doc.subscribed, expiresAt: NOW + 2 * DAY } };
    expect(toAdminUserRow("u1", soon, auth, NOW).endsSoon).toBe(true);
  });

  it("counts AI usage only for today", () => {
    const row = toAdminUserRow("u1", { ...doc, aiUsage: { day: "2026-12-09", count: 50 } }, auth, NOW);
    expect(row.aiToday).toBe(0);
  });

  it("falls back to the doc's index when the Auth record is gone", () => {
    const row = toAdminUserRow("u1", doc, null, NOW);
    expect(row.email).toBe("old@example.com");
    expect(row.isAdmin).toBe(true);
    expect(row.createdAt).toBe(NOW - 30 * DAY);
    expect(row.providers).toEqual([]);
  });

  it("a user without a doc is a free user with default tries", () => {
    const row = toAdminUserRow("u1", undefined, { ...auth, customClaims: {} }, NOW);
    expect(row.subscription.isActive).toBe(false);
    expect(row.subscription.freeAiTries).toBeGreaterThan(0);
    expect(row.isAdmin).toBe(false);
  });
});

describe("matchesFilter", () => {
  const active = toAdminUserRow("a", doc, auth, NOW);
  const expired = toAdminUserRow("b", { ...doc, subscribed: { ...doc.subscribed, expiresAt: NOW - DAY } }, auth, NOW);
  const blocked = toAdminUserRow("c", doc, { ...auth, disabled: true, customClaims: {} }, NOW);

  it("premium means active now, so an expired 'active' status is free", () => {
    expect(matchesFilter(active, "premium")).toBe(true);
    expect(matchesFilter(expired, "premium")).toBe(false);
    expect(matchesFilter(expired, "free")).toBe(true);
  });

  it("admins and blocked follow Auth", () => {
    expect(matchesFilter(active, "admins")).toBe(true);
    expect(matchesFilter(blocked, "admins")).toBe(false);
    expect(matchesFilter(blocked, "blocked")).toBe(true);
    expect(matchesFilter(blocked, "all")).toBe(true);
  });
});
