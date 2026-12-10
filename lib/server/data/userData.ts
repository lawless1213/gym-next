import "server-only";
import { adminBucket, adminDb } from "@/lib/firebase/firebase-admin";
import { reportError } from "@/lib/monitoring";

/**
 * Deletes everything stored for a user: `users/{uid}` with every subcollection and their Storage files
 * (`users/{uid}/…`). The Auth user is deleted by the caller (the client for "delete my account", the admin
 * action for admins). Callers check who may do this.
 */
export async function deleteUserDataByUid(uid: string): Promise<void> {
  await adminDb.recursiveDelete(adminDb.collection("users").doc(uid));

  try {
    await adminBucket().deleteFiles({ prefix: `users/${uid}/` });
  } catch (error) {
    reportError(error, "deleteUserDataByUid: failed to delete Storage files");
  }
}
