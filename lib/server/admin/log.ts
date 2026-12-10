import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/firebase-admin";
import { reportError } from "@/lib/monitoring";

export type AdminAction =
  | "subscription.grant"
  | "subscription.extend"
  | "subscription.cancel"
  | "ai.resetDaily"
  | "ai.restoreFreeTries"
  | "access.grantAdmin"
  | "access.revokeAdmin"
  | "access.disable"
  | "access.enable"
  | "account.delete";

/**
 * Audit log of admin actions (roadmap 5.5): `adminLog/{id}`, closed to clients by firestore.rules.
 * Call after the change succeeded. Uids only, plus the details the action needs (period, reason) — no emails or
 * other personal data, so the log can outlive deleted accounts.
 */
export async function logAdminAction(entry: {
  adminUid: string;
  action: AdminAction;
  targetUid: string;
  details?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    await adminDb
      .collection("adminLog")
      .add({ ...entry, details: entry.details ?? {}, createdAt: FieldValue.serverTimestamp() });
  } catch (error) {
    // The change itself already happened; a missing log line must not turn it into an error for the admin.
    reportError(error, "logAdminAction failed", { action: entry.action });
  }
}
