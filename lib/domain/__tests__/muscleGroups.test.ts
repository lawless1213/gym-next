import { describe, expect, it } from "vitest";
import { parseMuscleGroups } from "../muscleGroups";

describe("parseMuscleGroups", () => {
  it("parses both stored formats", () => {
    expect(parseMuscleGroups("biceps,triceps")).toEqual(["biceps", "triceps"]);
    expect(parseMuscleGroups("front-shoulders, rear-shoulders")).toEqual(["front-shoulders", "rear-shoulders"]);
  });

  it("normalises case, drops unknown values, empties and duplicates", () => {
    expect(parseMuscleGroups(" Chest ,, unknown, chest ")).toEqual(["chest"]);
  });

  it("returns [] for empty input", () => {
    expect(parseMuscleGroups("")).toEqual([]);
    expect(parseMuscleGroups(undefined)).toEqual([]);
  });
});
