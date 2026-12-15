"use server";

import { z } from "zod";
import { FieldValue, type Timestamp } from "firebase-admin/firestore";
import { adminBucket, adminDb } from "@/lib/firebase/firebase-admin";
import { AdminActionError, adminAction } from "@/lib/server/admin/action";
import { logAdminAction } from "@/lib/server/admin/log";
import { reportError } from "@/lib/monitoring";
import { EXERCISE_EQUIPMENT, EXERCISE_STATUSES } from "@/data/exercise";
import {
  CATALOG_BULK_LIMIT,
  catalogExerciseSchema,
  catalogImagePath,
  toAdminCatalogItem,
  toCatalogDoc,
  type AdminCatalogItem,
} from "@/lib/admin/catalog";
import type { AdminResult } from "@/lib/errors/admin";

// Admin "Exercise catalog" section (roadmap 5.2). Every action: adminAction (requireAdmin → zod) → Admin SDK → audit
// log. Clients can't write `exercises` (firestore.rules), so this is the only way to change the shared catalog.
// Exercises are never deleted: workouts, routines, records and progress keep their ids, so retiring one = archive.

const exercises = () => adminDb.collection("exercises");
const idSchema = z.string().trim().min(1).max(128);

function millis(value: unknown): number | null {
  return value && typeof (value as Timestamp).toMillis === "function" ? (value as Timestamp).toMillis() : null;
}

/** The whole catalog, drafts and archived included. It is small, so search and filters run in the browser. */
export async function listCatalog(idToken: string): Promise<AdminResult<AdminCatalogItem[]>> {
  return adminAction(idToken, z.undefined(), undefined, async () => {
    const snap = await exercises().get();
    return snap.docs.map((d) => {
      const data = d.data();
      return toAdminCatalogItem(d.id, data, millis(data.updatedAt) ?? millis(data.createdAt));
    });
  });
}

const saveSchema = z.object({
  /** null creates a new exercise. */
  id: idSchema.nullable(),
  exercise: catalogExerciseSchema,
  /** Optional status change in the same write ("Publish" saves and publishes). New exercises default to draft. */
  status: z.enum(EXERCISE_STATUSES).optional(),
});

/** Creates or updates a catalog exercise; returns its id. A replaced image uploaded by this editor is deleted. */
export async function saveCatalogExercise(
  idToken: string,
  input: z.input<typeof saveSchema>,
): Promise<AdminResult<{ id: string }>> {
  return adminAction(idToken, saveSchema, input, async (adminUid, { id, exercise, status }) => {
    const fields = { ...toCatalogDoc(exercise), updatedAt: FieldValue.serverTimestamp() };

    if (id === null) {
      const ref = await exercises().add({
        ...fields,
        status: status ?? "draft",
        createdAt: FieldValue.serverTimestamp(),
      });
      await logAdminAction({
        adminUid,
        action: "catalog.create",
        targetExerciseId: ref.id,
        details: { status: status ?? "draft" },
      });
      return { id: ref.id };
    }

    const ref = exercises().doc(id);
    const oldImage = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new AdminActionError("NOT_FOUND");
      tx.update(ref, status ? { ...fields, status } : fields);
      return (snap.get("imageUrl") as string | undefined) ?? null;
    });
    await logAdminAction({
      adminUid,
      action: "catalog.update",
      targetExerciseId: id,
      details: { status: status ?? null },
    });

    if (oldImage && oldImage !== exercise.imageUrl) await deleteCatalogImage(oldImage);
    return { id };
  });
}

const statusSchema = z.object({ id: idSchema, status: z.enum(EXERCISE_STATUSES) });

/** Publish, back to draft, archive or restore without touching the content. */
export async function setCatalogExerciseStatus(
  idToken: string,
  input: z.input<typeof statusSchema>,
): Promise<AdminResult> {
  const result = await adminAction(idToken, statusSchema, input, async (adminUid, { id, status }) => {
    const ref = exercises().doc(id);
    if (!(await ref.get()).exists) throw new AdminActionError("NOT_FOUND");
    await ref.update({ status, updatedAt: FieldValue.serverTimestamp() });
    await logAdminAction({ adminUid, action: "catalog.status", targetExerciseId: id, details: { status } });
  });
  return result.ok ? { ok: true } : result;
}

const bulkSchema = z.object({
  ids: z.array(idSchema).min(1).max(CATALOG_BULK_LIMIT),
  change: z.union([
    z.strictObject({ equipment: z.enum(EXERCISE_EQUIPMENT).nullable() }),
    z.strictObject({ status: z.enum(EXERCISE_STATUSES) }),
  ]),
});

export type CatalogBulkResult = { updated: string[]; missing: string[] };

/**
 * One change (equipment or status) for many exercises in one batch. Ids that no longer exist are skipped and returned
 * in `missing`, so the UI can keep them selected and say so.
 */
export async function bulkUpdateCatalog(
  idToken: string,
  input: z.input<typeof bulkSchema>,
): Promise<AdminResult<CatalogBulkResult>> {
  return adminAction(idToken, bulkSchema, input, async (adminUid, { ids, change }) => {
    const unique = [...new Set(ids)];
    const snaps = await adminDb.getAll(...unique.map((id) => exercises().doc(id)));
    const existing = snaps.filter((snap) => snap.exists);
    const batch = adminDb.batch();
    for (const snap of existing) batch.update(snap.ref, { ...change, updatedAt: FieldValue.serverTimestamp() });
    await batch.commit();

    const action = "status" in change ? "catalog.status" : "catalog.update";
    await Promise.all(
      existing.map((snap) =>
        logAdminAction({ adminUid, action, targetExerciseId: snap.id, details: { bulk: true, ...change } }),
      ),
    );
    return { updated: existing.map((s) => s.id), missing: snaps.filter((s) => !s.exists).map((s) => s.id) };
  });
}

/** Best effort: the exercise is already saved, a leftover file only costs storage. */
async function deleteCatalogImage(url: string) {
  const bucket = adminBucket();
  const path = catalogImagePath(url, bucket.name);
  if (!path) return;
  try {
    await bucket.file(path).delete({ ignoreNotFound: true });
  } catch (error) {
    reportError(error, "deleteCatalogImage failed", { path });
  }
}
