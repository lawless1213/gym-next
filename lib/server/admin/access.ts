import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin";

/**
 * Grants or revokes the `admin` custom claim (checked by requireAdmin) and keeps the search index in step
 * (`users/{uid}.account.role`, plus who granted it and when). Shared by the Users card and the Admins page; the
 * `pnpm admin:set` script does the same with `adminGrantedBy: "script"`.
 *
 * Revoking also revokes the user's refresh tokens: an ID token minted before still says `admin: true` for up to an
 * hour, and requireAdmin's `checkRevoked` turns it down only once the tokens are revoked. The user is signed out.
 */
export async function setAdminRights(grantedBy: string, uid: string, value: boolean): Promise<void> {
  const user = await adminAuth.getUser(uid);
  // setCustomUserClaims replaces all claims, so keep the others.
  const { admin: _previous, ...otherClaims } = user.customClaims ?? {};
  await adminAuth.setCustomUserClaims(uid, value ? { ...otherClaims, admin: true } : otherClaims);
  if (!value) await adminAuth.revokeRefreshTokens(uid);

  await adminDb
    .collection("users")
    .doc(uid)
    .set(
      {
        account: value
          ? { role: "admin", adminSince: FieldValue.serverTimestamp(), adminGrantedBy: grantedBy }
          : { role: null, adminSince: FieldValue.delete(), adminGrantedBy: FieldValue.delete() },
      },
      { merge: true },
    );
}
