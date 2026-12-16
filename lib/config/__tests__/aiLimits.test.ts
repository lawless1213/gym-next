import { describe, expect, it } from "vitest";
import { DEFAULT_AI_LIMITS, aiLimitsSchema, parseAiLimits } from "../aiLimits";

describe("parseAiLimits", () => {
  it("uses the defaults without a document", () => {
    expect(parseAiLimits(undefined)).toEqual(DEFAULT_AI_LIMITS);
  });

  it("takes valid fields and keeps the default for invalid ones", () => {
    expect(parseAiLimits({ premiumDaily: 80, freeTries: 3 })).toEqual({ premiumDaily: 80, freeTries: 3 });
    expect(parseAiLimits({ premiumDaily: 0, freeTries: 2.5, extra: true })).toEqual(DEFAULT_AI_LIMITS);
    expect(parseAiLimits({ premiumDaily: "80", freeTries: 0 })).toEqual({ ...DEFAULT_AI_LIMITS, freeTries: 0 });
  });
});

describe("aiLimitsSchema", () => {
  it("enforces the bounds", () => {
    expect(aiLimitsSchema.safeParse({ premiumDaily: 1000, freeTries: 50 }).success).toBe(true);
    expect(aiLimitsSchema.safeParse({ premiumDaily: 1001, freeTries: 5 }).success).toBe(false);
    expect(aiLimitsSchema.safeParse({ premiumDaily: 50, freeTries: -1 }).success).toBe(false);
  });
});
