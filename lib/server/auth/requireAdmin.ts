import "server-only";
import { adminAuth } from "@/lib/firebase/firebase-admin";
import { reportError } from "@/lib/monitoring";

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
  } catch (error) {
    // Expired / revoked tokens and disabled accounts are normal. Anything else (e.g. Admin SDK credentials for a
    // different Firebase project than the client's) means the server can't check anyone: report it.
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (!["auth/id-token-expired", "auth/id-token-revoked", "auth/user-disabled"].includes(code)) {
      reportError(error, "requireAdmin: ID token check failed", { code });
    }
    return { ok: false, error: "INVALID_SESSION" };
  }
}
