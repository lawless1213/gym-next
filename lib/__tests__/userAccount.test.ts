import { describe, expect, it } from "vitest";
import { accountIndexFrom, normalizeEmailQuery } from "../userAccount";

describe("accountIndexFrom", () => {
  it("copies the email and a lower-cased search key", () => {
    expect(accountIndexFrom({ email: " Max.Lift@Example.com " })).toEqual({
      email: "Max.Lift@Example.com",
      emailLower: "max.lift@example.com",
      role: null,
      disabled: false,
    });
  });

  it("maps only a literal true admin claim to the admin role", () => {
    expect(accountIndexFrom({ email: "a@b.c", admin: true }).role).toBe("admin");
    expect(accountIndexFrom({ email: "a@b.c", admin: "true" }).role).toBeNull();
  });

  it("handles accounts without an email (e.g. some social providers)", () => {
    expect(accountIndexFrom({ email: null, disabled: true })).toEqual({
      email: null,
      emailLower: null,
      role: null,
      disabled: true,
    });
  });
});

describe("normalizeEmailQuery", () => {
  it("trims and lower-cases", () => {
    expect(normalizeEmailQuery("  OLENA ")).toBe("olena");
  });
});
