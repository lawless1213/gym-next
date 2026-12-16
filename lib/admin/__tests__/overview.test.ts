import { describe, expect, it } from "vitest";
import { changeRatio, countByDay, newestUsers, summarizeOverview, toMillis } from "../overview";

const NOW = Date.parse("2026-12-16T12:00:00Z");
const at = (iso: string) => Date.parse(iso);

describe("countByDay", () => {
  it("counts per UTC day and ignores times outside the range", () => {
    const days = ["2026-12-14", "2026-12-15", "2026-12-16"];
    const times = [
      at("2026-12-14T23:59:00Z"),
      at("2026-12-15T00:00:00Z"),
      at("2026-12-15T10:00:00Z"),
      at("2026-12-01T10:00:00Z"),
    ];
    expect(countByDay(times, days)).toEqual([1, 2, 0]);
  });
});

describe("changeRatio", () => {
  it("returns the change as a fraction, or null without a previous value", () => {
    expect(changeRatio(114, 100)).toBeCloseTo(0.14);
    expect(changeRatio(5, 10)).toBe(-0.5);
    expect(changeRatio(3, 0)).toBeNull();
  });
});

describe("toMillis", () => {
  it("reads timestamps, numbers and date strings", () => {
    expect(toMillis({ toMillis: () => 42 })).toBe(42);
    expect(toMillis(7)).toBe(7);
    expect(toMillis("2026-12-16T00:00:00Z")).toBe(at("2026-12-16T00:00:00Z"));
    expect(toMillis("nope")).toBeNull();
    expect(toMillis(undefined)).toBeNull();
  });
});

describe("newestUsers", () => {
  it("puts the newest first and accounts without a date last", () => {
    const users = [
      { uid: "a", createdAt: 1 },
      { uid: "b", createdAt: null },
      { uid: "c", createdAt: 3 },
    ];
    expect(newestUsers(users, 2).map((u) => u.uid)).toEqual(["c", "a"]);
  });
});

describe("summarizeOverview", () => {
  const users = [
    { uid: "u1", email: null, createdAt: at("2026-12-16T08:00:00Z"), lastActiveAt: at("2026-12-16T09:00:00Z") },
    { uid: "u2", email: null, createdAt: at("2026-12-05T08:00:00Z"), lastActiveAt: at("2026-12-10T09:00:00Z") },
    { uid: "u3", email: null, createdAt: at("2026-11-01T08:00:00Z"), lastActiveAt: at("2026-12-01T09:00:00Z") },
    { uid: "u4", email: null, createdAt: null, lastActiveAt: null },
  ];
  const workouts = [
    { uid: "u1", startedAt: at("2026-12-16T09:30:00Z") },
    { uid: "u1", startedAt: at("2026-12-12T09:30:00Z") },
    { uid: "u2", startedAt: at("2026-12-10T10:00:00Z") },
    { uid: "u2", startedAt: at("2026-12-04T10:00:00Z") },
    { uid: "u3", startedAt: at("2026-12-03T10:00:00Z") },
  ];

  it("counts the week as the last 7 UTC days and the charts as 14", () => {
    const o = summarizeOverview(users, workouts, NOW);
    expect(o.users).toEqual({ total: 4, newThisWeek: 1 });
    expect(o.active).toEqual({ signedIn: 2, trained: 2 });
    expect(o.workouts).toEqual({ thisWeek: 3, lastWeek: 2 });
    expect(o.days).toHaveLength(14);
    expect(o.days[0].day).toBe("2026-12-03");
    expect(o.days.at(-1)).toEqual({ day: "2026-12-16", signups: 1, workouts: 1 });
    expect(o.days.find((d) => d.day === "2026-12-05")?.signups).toBe(1);
  });
});
