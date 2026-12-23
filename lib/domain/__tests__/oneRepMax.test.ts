import { describe, expect, it } from "vitest";
import {
  bestE1rm,
  csvField,
  e1rmSeries,
  epley,
  exercisesWithE1rm,
  historyCsv,
  percentOf,
  recordE1rm,
} from "../oneRepMax";

const set = (weight: number, reps: number, completed = true) => ({ weight, reps, completed });

describe("epley", () => {
  it("estimates, keeps a single as is, and skips what it can't estimate", () => {
    expect(epley(80, 8)).toBeCloseTo(101.3);
    expect(epley(100, 1)).toBe(100);
    expect(epley(0, 5)).toBeNull();
    expect(epley(60, 0)).toBeNull();
    expect(epley(40, 15)).toBeNull();
  });

  it("takes the best completed set", () => {
    expect(bestE1rm([set(80, 8), set(92.5, 5), set(100, 5, false)])).toBeCloseTo(107.9);
    expect(bestE1rm([set(20, 20)])).toBeNull();
  });
});

describe("records and percents", () => {
  it("uses the stored best estimate when it is higher", () => {
    expect(recordE1rm({ weight: 90, reps: 5 })).toBe(105);
    expect(recordE1rm({ weight: 90, reps: 5, e1rm: 108 })).toBe(108);
    expect(recordE1rm({ weight: 90, reps: 5, e1rm: 100 })).toBe(105);
    expect(recordE1rm(undefined)).toBeNull();
  });

  it("rounds working weights to 0.5", () => {
    expect(percentOf(105, 75)).toBe(79);
    expect(percentOf(108, 90)).toBe(97);
  });
});

describe("series", () => {
  const workouts = [
    { startedAt: "2026-12-10T10:00:00Z", exercises: [{ id: "bench", name: "B", sets: [set(80, 8)] }] },
    {
      startedAt: "2026-12-01T10:00:00Z",
      exercises: [
        { id: "bench", name: "B", sets: [set(75, 8)] },
        { id: "q", name: "Q", isQuick: true, sets: [set(50, 5)] },
      ],
    },
    { startedAt: "2026-12-05T10:00:00Z", exercises: [{ id: "squat", name: "S", sets: [set(100, 5)] }] },
  ];

  it("gives one point per workout, oldest first", () => {
    expect(e1rmSeries(workouts, "bench")).toEqual([
      { at: Date.parse("2026-12-01T10:00:00Z"), value: 95 },
      { at: Date.parse("2026-12-10T10:00:00Z"), value: 101.3 },
    ]);
  });

  it("lists exercises with estimates, most points first, without quick ones", () => {
    expect(exercisesWithE1rm(workouts).map((e) => e.id)).toEqual(["bench", "squat"]);
  });
});

describe("csv", () => {
  it("quotes and defuses fields", () => {
    expect(csvField('Жим, "важкий"')).toBe('"Жим, ""важкий"""');
    expect(csvField("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvField(null)).toBe("");
  });

  it("writes one row per set with a BOM", () => {
    const csv = historyCsv(
      [
        {
          startedAt: "2026-12-10T10:00:00Z",
          name: "Push",
          exercises: [{ id: "b", name: "Жим", sets: [set(80, 8), set(0, 0, false)] }],
        },
      ],
      (n) => String(n),
      "kg",
    );
    const lines = csv.replace("\uFEFF", "").trim().split("\r\n");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(lines[0]).toBe("date,workout,exercise,set,weight,unit,reps,completed,e1rm");
    expect(lines[1]).toMatch(/^2026-12-10 \d\d:00,Push,Жим,1,80,kg,8,true,101.3$/);
    expect(lines[2]).toMatch(/,Жим,2,0,kg,0,false,$/);
  });
});
