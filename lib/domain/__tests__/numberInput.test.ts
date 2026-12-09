import { describe, expect, it } from "vitest";
import { formatNumberText, parseNumberText, sanitizeNumberText, stepNumber } from "../numberInput";

describe("sanitizeNumberText", () => {
  it("keeps digits and one separator for decimals", () => {
    expect(sanitizeNumberText("62,5", "decimal")).toBe("62,5");
    expect(sanitizeNumberText("62.", "decimal")).toBe("62.");
    expect(sanitizeNumberText("6.2.5", "decimal")).toBe("6.25");
    expect(sanitizeNumberText("-1e3 kg", "decimal")).toBe("13");
  });

  it("keeps digits only for integers", () => {
    expect(sanitizeNumberText("12.5", "integer")).toBe("125");
    expect(sanitizeNumberText("1 0", "integer")).toBe("10");
  });
});

describe("parseNumberText", () => {
  it("accepts comma and dot, including unfinished input", () => {
    expect(parseNumberText("62,5", "decimal")).toBe(62.5);
    expect(parseNumberText("62.", "decimal")).toBe(62);
    expect(parseNumberText(".5", "decimal")).toBe(0.5);
  });

  it("rounds decimals to 2 places", () => {
    expect(parseNumberText("1.005", "decimal")).toBe(1);
    expect(parseNumberText("2.499", "decimal")).toBe(2.5);
  });

  it("returns 0 for empty, invalid or negative input", () => {
    expect(parseNumberText("", "decimal")).toBe(0);
    expect(parseNumberText(",", "decimal")).toBe(0);
    expect(parseNumberText("-5", "decimal")).toBe(0);
    expect(parseNumberText("", "integer")).toBe(0);
  });

  it("parses integers", () => {
    expect(parseNumberText("12", "integer")).toBe(12);
  });
});

describe("formatNumberText", () => {
  it("shows 0 as empty and keeps decimals", () => {
    expect(formatNumberText(0)).toBe("");
    expect(formatNumberText(undefined)).toBe("");
    expect(formatNumberText(62.5)).toBe("62.5");
  });
});

describe("stepNumber", () => {
  it("steps on the grid", () => {
    expect(stepNumber(60, 2.5)).toBe(62.5);
    expect(stepNumber(60, -2.5)).toBe(57.5);
    expect(stepNumber(100, 5)).toBe(105);
    expect(stepNumber(10, 1)).toBe(11);
  });

  it("snaps off-grid values to the next grid point", () => {
    expect(stepNumber(62.3, 2.5)).toBe(62.5);
    expect(stepNumber(62.3, -2.5)).toBe(60);
  });

  it("never goes below 0", () => {
    expect(stepNumber(0, -2.5)).toBe(0);
    expect(stepNumber(1, -2.5)).toBe(0);
  });
});
