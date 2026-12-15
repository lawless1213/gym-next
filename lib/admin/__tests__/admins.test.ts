import { describe, expect, it } from "vitest";
import { ADMIN_ACTIONS, adminLogType, isKnownAction, parseUserFilter, toGrantedBy, toLogDetails } from "../admins";

describe("adminLogType", () => {
  it("groups every known action by its prefix", () => {
    for (const action of ADMIN_ACTIONS) expect(adminLogType(action)).toBe(action.split(".")[0]);
  });

  it("returns null for unknown groups", () => {
    expect(adminLogType("billing.refund")).toBeNull();
    expect(adminLogType("")).toBeNull();
  });
});

describe("parseUserFilter", () => {
  it("takes an email (lower-cased) or a uid", () => {
    expect(parseUserFilter("  Nadia@Example.com ")).toEqual({ email: "nadia@example.com" });
    expect(parseUserFilter("Tpj5PCyUeLTZSFpH3auW6Dkn94T2")).toEqual({ uid: "Tpj5PCyUeLTZSFpH3auW6Dkn94T2" });
  });

  it("ignores empty input and rejects anything else", () => {
    expect(parseUserFilter("   ")).toBeNull();
    expect(parseUserFilter("ab")).toBeNull();
    expect(parseUserFilter("not a uid!")).toBeNull();
  });
});

describe("toGrantedBy", () => {
  const emails = new Map([["a1", "boss@example.com"]]);

  it("knows the script, admins (with email if known) and older grants", () => {
    expect(toGrantedBy("script", emails)).toEqual({ kind: "script" });
    expect(toGrantedBy("a1", emails)).toEqual({ kind: "admin", uid: "a1", email: "boss@example.com" });
    expect(toGrantedBy("gone", emails)).toEqual({ kind: "admin", uid: "gone", email: null });
    expect(toGrantedBy(undefined, emails)).toBeNull();
  });
});

describe("log entries", () => {
  it("keeps only flat primitive details", () => {
    expect(toLogDetails({ days: 30, note: "gift", bulk: true, equipment: null, nested: { x: 1 } })).toEqual({
      days: 30,
      note: "gift",
      bulk: true,
      equipment: null,
    });
    expect(toLogDetails(undefined)).toEqual({});
  });

  it("recognises known actions", () => {
    expect(isKnownAction("catalog.status")).toBe(true);
    expect(isKnownAction("catalog.delete")).toBe(false);
  });
});
