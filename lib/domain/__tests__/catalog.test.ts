import { describe, expect, it } from "vitest";
import { filterExercisesForAi, fitsEquipment, isPublishedExercise } from "../catalog";
import type { Exercise } from "@/types";

const ex = (id: string, muscleGroup: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  description: "",
  muscleGroup,
  imageUrl: "",
  isCustom: false,
  ...extra,
});

describe("isPublishedExercise", () => {
  it("treats docs without a status as published", () => {
    expect(isPublishedExercise({})).toBe(true);
    expect(isPublishedExercise({ status: "published" })).toBe(true);
  });

  it("hides drafts and archived exercises", () => {
    expect(isPublishedExercise({ status: "draft" })).toBe(false);
    expect(isPublishedExercise({ status: "archived" })).toBe(false);
  });
});

describe("fitsEquipment", () => {
  it("orders bodyweight < dumbbells < gym", () => {
    expect(fitsEquipment({ equipment: "bodyweight-only" }, "bodyweight-only")).toBe(true);
    expect(fitsEquipment({ equipment: "home-dumbbells" }, "bodyweight-only")).toBe(false);
    expect(fitsEquipment({ equipment: "home-dumbbells" }, "home-dumbbells")).toBe(true);
    expect(fitsEquipment({ equipment: "gym" }, "home-dumbbells")).toBe(false);
    expect(fitsEquipment({ equipment: "gym" }, "gym")).toBe(true);
    expect(fitsEquipment({ equipment: "bodyweight-only" }, "gym")).toBe(true);
  });

  it("lets exercises without equipment, and unknown setups, through", () => {
    expect(fitsEquipment({}, "bodyweight-only")).toBe(true);
    expect(fitsEquipment({ equipment: null }, "bodyweight-only")).toBe(true);
    expect(fitsEquipment({ equipment: "gym" }, undefined)).toBe(true);
    expect(fitsEquipment({ equipment: "gym" }, "spaceship")).toBe(true);
  });
});

describe("filterExercisesForAi", () => {
  const all = [
    ex("pushup", "chest, triceps", { equipment: "bodyweight-only" }),
    ex("press", "chest", { equipment: "gym" }),
    ex("shrug", "traps-middle"),
    ex("curl", "biceps"),
  ];

  it("matches whole muscle keys, in either stored format", () => {
    expect(filterExercisesForAi(all, ["chest"]).map((e) => e.id)).toEqual(["pushup", "press"]);
    expect(filterExercisesForAi(all, ["triceps"]).map((e) => e.id)).toEqual(["pushup"]);
    // "traps" must not match "traps-middle" (the old substring filter did).
    expect(filterExercisesForAi(all, ["traps"])).toEqual([]);
  });

  it("keeps everything for no groups, and drops what needs more equipment", () => {
    expect(filterExercisesForAi(all, []).map((e) => e.id)).toEqual(["pushup", "press", "shrug", "curl"]);
    expect(filterExercisesForAi(all, ["chest"], "bodyweight-only").map((e) => e.id)).toEqual(["pushup"]);
  });
});
