import { describe, expect, it } from "vitest";
import {
  catalogExerciseSchema,
  catalogImagePath,
  catalogName,
  matchesCatalogFilter,
  rangeIds,
  sortCatalog,
  toAdminCatalogItem,
  toCatalogDoc,
} from "../catalog";

const item = (id: string, data: Record<string, unknown>) => toAdminCatalogItem(id, data, null);

describe("toAdminCatalogItem", () => {
  it("reads a complete doc without issues; no status means published", () => {
    const row = item("bench", {
      name: { uk: "Жим лежачи", en: "Bench press" },
      description: { uk: "Опис", en: "Text" },
      muscleGroup: "chest,triceps",
      equipment: "gym",
      imageUrl: "https://example.com/a.webp",
    });
    expect(row).toMatchObject({
      name: { uk: "Жим лежачи", en: "Bench press" },
      muscleGroups: ["chest", "triceps"],
      unknownMuscles: [],
      equipment: "gym",
      status: "published",
      issues: [],
    });
  });

  it("flags old and incomplete docs", () => {
    const row = item("old", { name: "Push-up", description: "Down and up", muscleGroup: "chest, hips, Chest" });
    expect(row.name).toEqual({ uk: "Push-up", en: "Push-up" });
    expect(row.muscleGroups).toEqual(["chest"]);
    expect(row.unknownMuscles).toEqual(["hips"]);
    expect(row.issues).toEqual(["plainText", "unknownMuscles", "noImage"]);

    const empty = item("empty", { name: { uk: "Планка" }, status: "draft", equipment: "rocket" });
    expect(empty.status).toBe("draft");
    expect(empty.equipment).toBeNull();
    expect(empty.issues).toEqual(["noEnglish", "noMuscles", "noImage"]);
  });
});

describe("list helpers", () => {
  const rows = [
    item("b", { name: { uk: "Біцепс", en: "Curl" }, muscleGroup: "biceps", status: "draft" }),
    item("a", { name: { uk: "Аркуш", en: "" }, muscleGroup: "chest", imageUrl: "x" }),
    item("c", { name: { uk: "Віджимання", en: "Push-up" }, muscleGroup: "chest", status: "archived", imageUrl: "x" }),
  ];

  it("names fall back to the other language", () => {
    expect(catalogName(rows[1], "en")).toBe("Аркуш");
    expect(catalogName(rows[0], "en")).toBe("Curl");
  });

  it("sorts by the UI language", () => {
    expect(sortCatalog(rows, "uk").map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(sortCatalog(rows, "en").map((r) => r.id)).toEqual(["b", "c", "a"]);
  });

  it("filters by status, issues, muscle and query (both languages or id)", () => {
    const ids = (filter: Parameters<typeof matchesCatalogFilter>[1]) =>
      rows.filter((r) => matchesCatalogFilter(r, filter)).map((r) => r.id);
    expect(ids({ filter: "draft", query: "", muscle: "" })).toEqual(["b"]);
    expect(ids({ filter: "needsFix", query: "", muscle: "" })).toEqual(["b", "a"]);
    expect(ids({ filter: "all", query: "", muscle: "chest" })).toEqual(["a", "c"]);
    expect(ids({ filter: "all", query: "push", muscle: "" })).toEqual(["c"]);
    expect(ids({ filter: "all", query: "a", muscle: "" })).toContain("a");
  });
});

describe("equipment filter, sorting and range selection", () => {
  const rows = [
    toAdminCatalogItem("a", { name: { uk: "А" }, muscleGroup: "chest", equipment: "gym" }, 100),
    toAdminCatalogItem("b", { name: { uk: "Б", en: "B" }, muscleGroup: "chest", imageUrl: "x" }, 300),
    toAdminCatalogItem(
      "c",
      { name: { uk: "В", en: "C" }, muscleGroup: "chest", equipment: "bodyweight-only", imageUrl: "x" },
      null,
    ),
  ];
  const base = { filter: "all" as const, query: "", muscle: "" as const };

  it("filters by equipment level or by 'not set'", () => {
    expect(rows.filter((r) => matchesCatalogFilter(r, { ...base, equipment: "gym" })).map((r) => r.id)).toEqual(["a"]);
    expect(rows.filter((r) => matchesCatalogFilter(r, { ...base, equipment: "none" })).map((r) => r.id)).toEqual(["b"]);
    expect(rows.filter((r) => matchesCatalogFilter(r, { ...base, equipment: "" }))).toHaveLength(3);
  });

  it("sorts by last change (never changed last) and by number of issues", () => {
    expect(sortCatalog(rows, "uk", "updated").map((r) => r.id)).toEqual(["b", "a", "c"]);
    // a: no English + no image; b, c: none → a first, then by name.
    expect(sortCatalog(rows, "uk", "issues").map((r) => r.id)).toEqual(["a", "b", "c"]);
  });

  it("selects a range in list order, in either direction", () => {
    const ids = ["a", "b", "c", "d"];
    expect(rangeIds(ids, "b", "d")).toEqual(["b", "c", "d"]);
    expect(rangeIds(ids, "d", "a")).toEqual(["a", "b", "c", "d"]);
    expect(rangeIds(ids, null, "c")).toEqual(["c"]);
    expect(rangeIds(ids, "gone", "c")).toEqual(["c"]);
    expect(rangeIds(ids, "a", "gone")).toEqual([]);
  });
});

describe("editing", () => {
  const valid = {
    name: { uk: " Жим ", en: "" },
    description: { uk: "", en: "" },
    muscleGroups: ["chest", "chest", "triceps"],
    equipment: null,
    imageUrl: null,
  };

  it("validates: Ukrainian name and one muscle are required", () => {
    expect(catalogExerciseSchema.safeParse(valid).success).toBe(true);
    expect(catalogExerciseSchema.safeParse({ ...valid, name: { uk: "Ж", en: "" } }).success).toBe(false);
    expect(catalogExerciseSchema.safeParse({ ...valid, muscleGroups: [] }).success).toBe(false);
    expect(catalogExerciseSchema.safeParse({ ...valid, muscleGroups: ["wings"] }).success).toBe(false);
  });

  it("writes the formats the app reads; empty English is left out", () => {
    const parsed = catalogExerciseSchema.parse(valid);
    expect(toCatalogDoc(parsed)).toEqual({
      name: { uk: "Жим" },
      description: { uk: "" },
      muscleGroup: "chest,triceps",
      equipment: null,
      imageUrl: "",
    });
  });

  it("only deletes images the editor uploaded to our bucket", () => {
    const url = (bucket: string, path: string) =>
      `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=t`;
    expect(catalogImagePath(url("app.appspot.com", "preview/catalog/x.webp"), "app.appspot.com")).toBe(
      "preview/catalog/x.webp",
    );
    expect(catalogImagePath(url("app.appspot.com", "preview/bench.png"), "app.appspot.com")).toBeNull();
    expect(catalogImagePath(url("other", "preview/catalog/x.webp"), "app.appspot.com")).toBeNull();
    expect(catalogImagePath(url("app.appspot.com", "preview/catalog/../users/a.png"), "app.appspot.com")).toBeNull();
    expect(catalogImagePath("https://example.com/preview/catalog/x.webp", "app.appspot.com")).toBeNull();
    expect(catalogImagePath(null, "app.appspot.com")).toBeNull();
  });
});
