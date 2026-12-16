import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { accountIndexFrom } from "../../lib/userAccount";
import { E2E_ADMIN, E2E_EXERCISE_NAME, E2E_FREE_USER, E2E_ROUTINE_NAME, E2E_USER } from "./fixtures";

const WEEK_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

/**
 * Wipes and seeds the emulators: a verified premium user with one routine scheduled for every day, an admin
 * (custom claim) and a free account for the admin specs.
 * Runs before the suite (global setup) and before each test, so tests do not depend on each other
 * (e.g. a workout finished in one test marks today's routine as completed for the next one).
 */
export async function seedEmulators() {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("E2E must run against emulators. Use `pnpm test:e2e`.");
  }

  const projectId = process.env.FIREBASE_PROJECT_ID!;
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);
  const db = getFirestore(app);

  // Clean state on every run.
  await fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    {
      method: "DELETE",
    },
  );
  await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${projectId}/accounts`, {
    method: "DELETE",
  });

  const user = await auth.createUser({ ...E2E_USER, emailVerified: true });

  const exerciseRef = db.doc("exercises/e2e-bench");
  await exerciseRef.set({
    name: { en: E2E_EXERCISE_NAME, uk: E2E_EXERCISE_NAME },
    description: { en: "Smoke test exercise", uk: "Тестова вправа" },
    muscleGroup: "chest",
    imageUrl: "",
  });

  const routineRef = db.doc(`users/${user.uid}/routines/e2e-push`);
  await routineRef.set({ name: E2E_ROUTINE_NAME, color: "#4F46E5", exercises: [exerciseRef] });

  await db.doc(`users/${user.uid}`).set({
    displayName: E2E_USER.displayName,
    avatarUrl: "",
    language: "en",
    createdAt: FieldValue.serverTimestamp(),
    subscribed: { plan: "lifetime", status: "active", expiresAt: null, freeAiTries: 5 },
    schedule: Object.fromEntries(WEEK_DAYS.map((day) => [day, [routineRef]])),
    account: accountOf(E2E_USER.email, false),
  });

  const admin = await auth.createUser({ ...E2E_ADMIN, emailVerified: true });
  await auth.setCustomUserClaims(admin.uid, { admin: true });
  await db.doc(`users/${admin.uid}`).set({
    displayName: E2E_ADMIN.displayName,
    language: "en",
    createdAt: FieldValue.serverTimestamp(),
    subscribed: NO_PLAN,
    account: accountOf(E2E_ADMIN.email, true),
  });

  const free = await auth.createUser({ ...E2E_FREE_USER, emailVerified: true });
  await db.doc(`users/${free.uid}`).set({
    displayName: E2E_FREE_USER.displayName,
    language: "en",
    createdAt: FieldValue.serverTimestamp(),
    subscribed: NO_PLAN,
    account: accountOf(E2E_FREE_USER.email, false),
  });
}

const NO_PLAN = { plan: null, status: "none", expiresAt: null, freeAiTries: 5, source: null, note: null };

/** The `account` mirror that initUserDoc writes (lib/userAccount.ts), so the admin users list can search it. */
function accountOf(email: string, admin: boolean) {
  return accountIndexFrom({ email, admin });
}

export default seedEmulators;
