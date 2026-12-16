import { describe, expect, it } from "vitest";
import {
  DEFAULT_REST_SETTINGS,
  REST_OVERRIDES_MAX,
  adjustRun,
  formatRestClock,
  nextOpenSet,
  parseRestSettings,
  remainingShare,
  restSecondsFor,
  startRun,
  withExerciseRest,
} from "../restTimer";

describe("parseRestSettings", () => {
  it("falls back to the defaults field by field", () => {
    expect(parseRestSettings(undefined)).toEqual(DEFAULT_REST_SETTINGS);
    expect(
      parseRestSettings({ seconds: 90, sound: false, autoStart: "yes", perExercise: { a: 60, b: 5, c: "x" } }),
    ).toEqual({
      ...DEFAULT_REST_SETTINGS,
      seconds: 90,
      sound: false,
      perExercise: { a: 60 },
    });
    expect(parseRestSettings({ seconds: 2.5 }).seconds).toBe(DEFAULT_REST_SETTINGS.seconds);
  });
});

describe("per-exercise rest", () => {
  it("uses the exercise's own rest, else the default", () => {
    const s = withExerciseRest(DEFAULT_REST_SETTINGS, "bench", 180);
    expect(restSecondsFor(s, "bench")).toBe(180);
    expect(restSecondsFor(s, "fly")).toBe(120);
    expect(restSecondsFor(withExerciseRest(s, "bench", null), "bench")).toBe(120);
  });

  it("keeps at most the cap, dropping the oldest", () => {
    let s = DEFAULT_REST_SETTINGS;
    for (let i = 0; i <= REST_OVERRIDES_MAX; i++) s = withExerciseRest(s, `e${i}`, 60);
    expect(Object.keys(s.perExercise)).toHaveLength(REST_OVERRIDES_MAX);
    expect(s.perExercise.e0).toBeUndefined();
    expect(s.perExercise[`e${REST_OVERRIDES_MAX}`]).toBe(60);
  });
});

describe("nextOpenSet", () => {
  const sets = (...done: boolean[]) => done.map((completed) => ({ completed }));
  const exercises = [
    { id: "a", sets: sets(true, false, false) },
    { id: "b", sets: sets(false, false) },
  ];

  it("goes to the next set of the same exercise", () => {
    expect(nextOpenSet(exercises, { exerciseId: "a", setIndex: 1 })).toEqual({ exerciseId: "a", setIndex: 2 });
  });

  it("moves on to the next exercise, then wraps round", () => {
    expect(nextOpenSet(exercises, { exerciseId: "a", setIndex: 2 })).toEqual({ exerciseId: "b", setIndex: 0 });
    const onlyEarlier = [
      { id: "a", sets: sets(false, true, false) },
      { id: "b", sets: sets(true) },
    ];
    expect(nextOpenSet(onlyEarlier, { exerciseId: "a", setIndex: 2 })).toEqual({ exerciseId: "a", setIndex: 0 });
    const left = [
      { id: "a", sets: sets(true, true) },
      { id: "b", sets: sets(false, true) },
    ];
    expect(nextOpenSet(left, { exerciseId: "a", setIndex: 1 })).toEqual({ exerciseId: "b", setIndex: 0 });
    expect(
      nextOpenSet(
        [
          { id: "a", sets: sets(false) },
          { id: "b", sets: sets(true) },
        ],
        { exerciseId: "b", setIndex: 0 },
      ),
    ).toEqual({
      exerciseId: "a",
      setIndex: 0,
    });
  });

  it("returns null when everything is done", () => {
    expect(nextOpenSet([{ id: "a", sets: sets(true, false) }], { exerciseId: "a", setIndex: 1 })).toBeNull();
  });
});

describe("runs", () => {
  const run = startRun(90, "a", null, 1_000);

  it("counts from the end time", () => {
    expect(run.endsAt).toBe(91_000);
    expect(remainingShare(run, 46_000)).toBeCloseTo(0.5);
    expect(remainingShare(run, 200_000)).toBe(0);
  });

  it("adjusts and ends quietly when taken to zero", () => {
    expect(adjustRun(run, 15, 1_000)?.endsAt).toBe(106_000);
    expect(adjustRun(run, -15, 80_000)).toBeNull();
  });

  it("formats the clock", () => {
    expect(formatRestClock(84_000)).toBe("1:24");
    expect(formatRestClock(200)).toBe("0:01");
    expect(formatRestClock(12_900, false)).toBe("0:12");
  });
});
