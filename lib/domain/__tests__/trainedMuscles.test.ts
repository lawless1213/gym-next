import { describe, expect, it } from "vitest";
import { muscleLevel, muscleLevels, setsByMuscle, topMuscles, untrainedRegions } from "../trainedMuscles";

const sets = (done: number, open = 0) => [
  ...Array.from({ length: done }, () => ({ completed: true })),
  ...Array.from({ length: open }, () => ({ completed: false })),
];

describe("setsByMuscle", () => {
  it("counts completed sets for every group of an exercise, across workouts", () => {
    const result = setsByMuscle([
      {
        exercises: [
          { muscleGroup: "chest,triceps", sets: sets(3, 1) },
          { muscleGroup: "Biceps, unknown", sets: sets(2) },
        ],
      },
      {
        exercises: [
          { muscleGroup: "chest", sets: sets(4) },
          { muscleGroup: undefined, sets: sets(5) },
          { muscleGroup: "quads", sets: sets(0, 3) },
        ],
      },
    ]);
    expect(result).toEqual({ chest: 7, triceps: 3, biceps: 2 });
  });
});

describe("levels", () => {
  it("uses higher thresholds for a month", () => {
    expect([0, 1, 4, 9].map((n) => muscleLevel(n, "week"))).toEqual([0, 1, 2, 3]);
    expect([8, 9, 20, 21].map((n) => muscleLevel(n, "month"))).toEqual([1, 2, 2, 3]);
    expect(muscleLevels({ chest: 10, biceps: 2 }, "week")).toEqual({ chest: 3, biceps: 1 });
  });
});

describe("top and untrained", () => {
  it("lists the most trained groups", () => {
    expect(topMuscles({ chest: 3, lats: 9, biceps: 0, triceps: 5 }, 2)).toEqual([
      { group: "lats", sets: 9 },
      { group: "triceps", sets: 5 },
    ]);
  });

  it("names regions with no sets at all", () => {
    expect(untrainedRegions({ chest: 3, lats: 2, "front-shoulders": 1, biceps: 1, abdominals: 2 })).toEqual(["legs"]);
    expect(untrainedRegions({})).toEqual(["chest", "back", "shoulders", "arms", "core", "legs"]);
  });
});
