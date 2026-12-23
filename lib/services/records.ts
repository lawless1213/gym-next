import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/config/firebaseConfig";
import { RecordsMap } from "@/types";
import { Period } from "@/types";
import { toEpoch } from "@/lib/domain/oneRepMax";

export async function getUserRecords(
  userId: string,
  period: Period = "all",
  exerciseIds?: string[],
): Promise<RecordsMap> {
  const snap = await getDoc(doc(db, "users", userId, "stats", "records"));

  if (!snap.exists()) return {};

  const records = snap.data() as RecordsMap;

  let startDate: Date | null = null;
  if (period !== "all") {
    const now = new Date();
    if (period === "week") {
      const daysFromMonday = now.getDay() === 0 ? 6 : now.getDay() - 1;
      startDate = new Date(now);
      startDate.setDate(now.getDate() - daysFromMonday);
      startDate.setHours(0, 0, 0, 0);
    } else {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }
  }

  if (period === "all" && !exerciseIds) return records;

  const filteredRecords: RecordsMap = {};

  for (const [exerciseId, record] of Object.entries(records)) {
    const matchesExercise = exerciseIds ? exerciseIds.includes(exerciseId) : true;
    // A just-written record has date null until its serverTimestamp is confirmed: count it as now.
    const recordedAt = toEpoch(record.date) ?? Date.now();
    const matchesPeriod = startDate ? recordedAt >= startDate.getTime() : true;
    if (matchesExercise && matchesPeriod) {
      filteredRecords[exerciseId] = {
        ...record,
        date: recordedAt as unknown as typeof record.date,
      };
    }
  }

  return filteredRecords;
}
