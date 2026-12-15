// Shapes and pure helpers of the admin "Exercise catalog" section (roadmap 5.2). No Firebase imports: used by the
// server actions (lib/server/actions/admin/catalog.ts) and the admin UI, and covered by unit tests.
import { z } from "zod";
import { EXERCISE_EQUIPMENT, EXERCISE_STATUSES, MUSCLE_GROUPS } from "@/data/exercise";
import { parseMuscleGroups } from "@/lib/domain/muscleGroups";
import type { ExerciseEquipment, ExerciseStatus } from "@/types/exercise";
import type { MuscleGroup } from "@/types/common";

/** Things the list flags so old catalog docs get fixed over time. */
export const CATALOG_ISSUES = ["noEnglish", "plainText", "unknownMuscles", "noMuscles", "noImage"] as const;
export type CatalogIssue = (typeof CATALOG_ISSUES)[number];

export const CATALOG_FILTERS = ["all", "published", "draft", "archived", "needsFix"] as const;
export type CatalogFilter = (typeof CATALOG_FILTERS)[number];

export type CatalogText = { uk: string; en: string };

export type AdminCatalogItem = {
  id: string;
  name: CatalogText;
  description: CatalogText;
  muscleGroups: MuscleGroup[];
  /** Values in `muscleGroup` that aren't known keys; dropped on the next save. */
  unknownMuscles: string[];
  equipment: ExerciseEquipment | null;
  imageUrl: string | null;
  status: ExerciseStatus;
  updatedAt: number | null;
  issues: CatalogIssue[];
};

const isEquipment = (value: unknown): value is ExerciseEquipment =>
  (EXERCISE_EQUIPMENT as readonly unknown[]).includes(value);
const isStatus = (value: unknown): value is ExerciseStatus => (EXERCISE_STATUSES as readonly unknown[]).includes(value);

/**
 * `name` / `description` are either `{ uk, en }` or a plain string (older docs). A plain string fills both
 * languages, which is exactly what the app shows for it today (getLocalizedText).
 */
export function toCatalogText(value: unknown): { text: CatalogText; plain: boolean } {
  if (typeof value === "string") return { text: { uk: value, en: value }, plain: value.trim() !== "" };
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    const str = (x: unknown) => (typeof x === "string" ? x : "");
    return { text: { uk: str(v.uk), en: str(v.en) }, plain: false };
  }
  return { text: { uk: "", en: "" }, plain: false };
}

/** A catalog doc as the admin list shows it. `updatedAt` is passed in as millis (the server converts Timestamps). */
export function toAdminCatalogItem(
  id: string,
  data: Record<string, unknown>,
  updatedAt: number | null,
): AdminCatalogItem {
  const name = toCatalogText(data.name);
  const description = toCatalogText(data.description);
  const rawMuscles = typeof data.muscleGroup === "string" ? data.muscleGroup : "";
  const muscleGroups = parseMuscleGroups(rawMuscles);
  const known = new Set<string>(muscleGroups);
  const unknownMuscles = rawMuscles
    .split(",")
    .map((m) => m.trim().toLowerCase())
    .filter((m) => m && !known.has(m));
  const imageUrl = typeof data.imageUrl === "string" && data.imageUrl ? data.imageUrl : null;

  const issues: CatalogIssue[] = [];
  if (!name.plain && !name.text.en.trim()) issues.push("noEnglish");
  if (name.plain || description.plain) issues.push("plainText");
  if (unknownMuscles.length > 0) issues.push("unknownMuscles");
  if (muscleGroups.length === 0) issues.push("noMuscles");
  if (!imageUrl) issues.push("noImage");

  return {
    id,
    name: name.text,
    description: description.text,
    muscleGroups,
    unknownMuscles,
    equipment: isEquipment(data.equipment) ? data.equipment : null,
    imageUrl,
    status: isStatus(data.status) ? data.status : "published",
    updatedAt,
    issues,
  };
}

/** The name shown in the admin list: the UI language, else the other one. */
export function catalogName(item: Pick<AdminCatalogItem, "name">, locale: string): string {
  const own = locale === "en" ? item.name.en : item.name.uk;
  return (own || item.name.uk || item.name.en).trim();
}

/** Equipment filter: any, one level, or exercises without equipment set. */
export type CatalogEquipmentFilter = ExerciseEquipment | "none" | "";

export type CatalogQuery = {
  filter: CatalogFilter;
  query: string;
  muscle: MuscleGroup | "";
  equipment?: CatalogEquipmentFilter;
};

export function matchesCatalogFilter(
  item: AdminCatalogItem,
  { filter, query, muscle, equipment = "" }: CatalogQuery,
): boolean {
  if (filter === "needsFix" ? item.issues.length === 0 : filter !== "all" && item.status !== filter) return false;
  if (muscle && !item.muscleGroups.includes(muscle)) return false;
  if (equipment && (equipment === "none" ? item.equipment !== null : item.equipment !== equipment)) return false;
  const q = query.trim().toLowerCase();
  return (
    !q || item.name.uk.toLowerCase().includes(q) || item.name.en.toLowerCase().includes(q) || item.id === query.trim()
  );
}

export const CATALOG_SORTS = ["name", "updated", "issues"] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

/** Rows shown at first and added by "Show more". */
export const CATALOG_PAGE_SIZE = 50;

/**
 * `name`: by name in the UI language; `updated`: last edited first (never edited last); `issues`: most issues first.
 * Ties fall back to the name, then the id, so the order is stable.
 */
export function sortCatalog(items: AdminCatalogItem[], locale: string, sort: CatalogSort = "name"): AdminCatalogItem[] {
  const byName = (a: AdminCatalogItem, b: AdminCatalogItem) =>
    catalogName(a, locale).localeCompare(catalogName(b, locale), locale) || a.id.localeCompare(b.id);
  const first = (a: AdminCatalogItem, b: AdminCatalogItem) =>
    sort === "updated"
      ? (b.updatedAt ?? -Infinity) - (a.updatedAt ?? -Infinity)
      : sort === "issues"
        ? b.issues.length - a.issues.length
        : 0;
  return [...items].sort((a, b) => first(a, b) || byName(a, b));
}

/**
 * Shift+click selection: the ids from the last clicked row to this one, in list order (both included). Falls back to
 * just this row when the anchor is no longer in the list.
 */
export function rangeIds(ids: string[], anchor: string | null, target: string): string[] {
  const to = ids.indexOf(target);
  const from = anchor === null ? -1 : ids.indexOf(anchor);
  if (to < 0) return [];
  if (from < 0) return [target];
  return ids.slice(Math.min(from, to), Math.max(from, to) + 1);
}

// ── Editing ─────────────────────────────────────────────────────────────────

const text = (max: number) => z.string().trim().max(max);

/** What the editor sends (and the server validates). Ukrainian is required; English may be filled later. */
/** Most exercises one bulk action changes (one Firestore batch, well under its 500 writes). */
export const CATALOG_BULK_LIMIT = 100;

export const catalogExerciseSchema = z.object({
  name: z.object({ uk: text(100).min(2), en: text(100) }),
  description: z.object({ uk: text(1000), en: text(1000) }),
  muscleGroups: z.array(z.enum(MUSCLE_GROUPS)).min(1).max(MUSCLE_GROUPS.length),
  equipment: z.enum(EXERCISE_EQUIPMENT).nullable(),
  imageUrl: z.string().url().max(2000).nullable(),
});
export type CatalogExerciseInput = z.infer<typeof catalogExerciseSchema>;

/** Firestore fields for a catalog exercise, in the formats the app already reads. Empty English is left out. */
export function toCatalogDoc(input: CatalogExerciseInput) {
  const localized = (t: { uk: string; en: string }) => (t.en ? { uk: t.uk, en: t.en } : { uk: t.uk });
  return {
    name: localized(input.name),
    description: localized(input.description),
    muscleGroup: [...new Set(input.muscleGroups)].join(","),
    equipment: input.equipment,
    imageUrl: input.imageUrl ?? "",
  };
}

/** Storage folder of catalog images (storage.rules: public read, admins write). */
export const CATALOG_IMAGE_DIR = "preview/catalog";

/**
 * Storage object path of a Firebase download URL in the admin upload folder, else null. Used to delete a replaced
 * image: only files this editor uploaded (older images in `preview/` may be shared by several docs), and never a URL
 * that isn't a Firebase Storage download link.
 */
export function catalogImagePath(url: string | null | undefined, bucket: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname !== "firebasestorage.googleapis.com") return null;
    const match = u.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if (!match || match[1] !== bucket) return null;
    const path = decodeURIComponent(match[2]);
    return path.startsWith(`${CATALOG_IMAGE_DIR}/`) && !path.includes("..") ? path : null;
  } catch {
    return null;
  }
}
