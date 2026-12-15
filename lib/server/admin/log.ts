import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/firebase-admin";
import { reportError } from "@/lib/monitoring";
import { adminLogType, type AdminAction } from "@/lib/admin/admins";

export type { AdminAction };

/**
 * Audit log of admin actions (roadmap 5.5): `adminLog/{id}`, closed to clients by firestore.rules.
 * Call after the change succeeded. Ids only, plus the details the action needs (period, reason) — no emails or
 * other personal data, so the log can outlive deleted accounts.
 */
export async function logAdminAction(entry: {
  adminUid: string;
  action: AdminAction;
  /** The user the action changed (Users section)… */
  targetUid?: string;
  /** …or the catalog exercise (Catalog section). */
  targetExerciseId?: string;
  details?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    await adminDb
      .collection("adminLog")
      // `type` (the action's group) is what the log filter in /admin/admins queries.
      .add({
        ...entry,
        type: adminLogType(entry.action),
        details: entry.details ?? {},
        createdAt: FieldValue.serverTimestamp(),
      });
  } catch (error) {
    // The change itself already happened; a missing log line must not turn it into an error for the admin.
    reportError(error, "logAdminAction failed", { action: entry.action });
  }
}
