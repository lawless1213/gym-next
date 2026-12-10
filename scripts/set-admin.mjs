// Grants or revokes the `admin` custom claim (checked by lib/server/auth/requireAdmin.ts).
//   pnpm admin:set user@example.com            grant
//   pnpm admin:set user@example.com --revoke   revoke
// Also updates users/{uid}.account.role, the index the admin panel filters by.
// Reads FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY from .env.local (same service account as
// the app). The user must sign out and in again (or wait up to an hour) for the new claim to reach their token.
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const [email, flag] = process.argv.slice(2);
if (!email || (flag && flag !== "--revoke")) {
  console.error("Usage: pnpm admin:set <email> [--revoke]");
  process.exit(1);
}

const app = process.env.FIREBASE_AUTH_EMULATOR_HOST
  ? initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID })
  : initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
    });

const auth = getAuth(app);
const user = await auth.getUserByEmail(email);
// setCustomUserClaims replaces all claims, so keep the others.
const { admin: _previous, ...otherClaims } = user.customClaims ?? {};
await auth.setCustomUserClaims(user.uid, flag === "--revoke" ? otherClaims : { ...otherClaims, admin: true });
// Admin search index (lib/userAccount.ts): the "Admins" filter in /admin/users reads it.
await getFirestore(app)
  .doc(`users/${user.uid}`)
  .set({ account: { role: flag === "--revoke" ? null : "admin" } }, { merge: true });
console.warn(`${flag === "--revoke" ? "Revoked" : "Granted"} admin for ${email} (${user.uid}).`);
