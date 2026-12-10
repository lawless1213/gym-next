import "server-only";
import { adminAuth } from "@/lib/firebase/firebase-admin";

export type AdminCheck = { ok: true; uid: string } | { ok: false; error: "INVALID_SESSION" | "FORBIDDEN" };

/**
 * Guard for every admin server action: verifies the Firebase ID token and the `admin` custom claim
 * (granted with `pnpm admin:set <email>`, scripts/set-admin.mjs). The /admin UI gate is only cosmetic —
 * this check is what protects admin data, so call it first in each admin action.
 */
export async function requireAdmin(idToken: string): Promise<AdminCheck> {
  try {
    // checkRevoked: a revoked claim or disabled account must stop working at once.
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    return decoded.admin === true ? { ok: true, uid: decoded.uid } : { ok: false, error: "FORBIDDEN" };
  } catch {
    return { ok: false, error: "INVALID_SESSION" };
  }
}
