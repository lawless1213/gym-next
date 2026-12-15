import "server-only";
import { adminDb } from "@/lib/firebase/firebase-admin";
import type { Exercise } from "@/types";
import { toPlain } from "./serialize";
import { reportError } from "@/lib/monitoring";
import { isPublishedExercise } from "@/lib/domain/catalog";

/** Server-side (Admin SDK) counterpart of lib/services/exercises.ts. */
export async function getCommonExercises(): Promise<Exercise[]> {
  try {
    const snap = await adminDb.collection("exercises").orderBy("name").get();
    // Same visibility as the client catalog: the AI must not pick drafts or archived exercises.
    return snap.docs
      .map((d) => ({ ...toPlain<object>(d.data()), isCustom: false, id: d.id }) as Exercise)
      .filter(isPublishedExercise);
  } catch (error) {
    reportError(error, "getCommonExercises (admin) failed:");
    return [];
  }
}

export async function getUserExercises(userId: string): Promise<Exercise[]> {
  if (!userId) return [];
  try {
    const snap = await adminDb.collection("users").doc(userId).collection("exercises").orderBy("name").get();
    return snap.docs.map((d) => ({ ...toPlain<object>(d.data()), isCustom: true, id: d.id }) as Exercise);
  } catch (error) {
    reportError(error, "getUserExercises (admin) failed:");
    return [];
  }
}

export async function getAllExercises(userId: string): Promise<Exercise[]> {
  const [common, user] = await Promise.all([getCommonExercises(), getUserExercises(userId)]);
  return [...common, ...user];
}
