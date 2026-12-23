import type { Timestamp } from "firebase/firestore";
import { LocalizedText } from "./common";

export interface PersonalRecord {
  date: Timestamp;
  exerciseName: LocalizedText;
  reps: number;
  prevReps?: number;
  weight: number;
  prevWeight?: number;
  exerciseId: string;
  /** Best one-rep max estimate ever (lib/domain/oneRepMax.ts); missing on records saved before it existed. */
  e1rm?: number;
}

export type RecordsMap = Record<string, PersonalRecord>;
