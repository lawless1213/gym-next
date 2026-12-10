// lib/services/user.ts
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/config/firebaseConfig";
import type { UserSubscription } from "@/types/subscribe";
import { toUserSubscription } from "@/lib/subscription";

export type UserParams = {
  theme: "light" | "dark" | "system";
  language: "en" | "uk";
  gender: "male" | "female";
  distance: "cm" | "in";
  weight: "kg" | "lb";
  height: number | null;
  avatarUrl: string | null;
  createdAt?: number | null;
  subscribed: UserSubscription;
};

export async function getUserParams(userId: string): Promise<Partial<UserParams>> {
  const snapshot = await getDoc(doc(db, "users", userId));

  if (!snapshot.exists()) {
    return {};
  }

  // `schedule` is loaded separately (useSchedule); `account` and `aiUsage` are server-side data
  // (admin search index, AI counters) and don't belong in the cached params.
  const { schedule: _schedule, account: _account, aiUsage: _aiUsage, ...rest } = snapshot.data();

  return {
    ...rest,
    createdAt: rest.createdAt?.toMillis?.() ?? null,
    subscribed: toUserSubscription(rest.subscribed),
  } as Partial<UserParams>;
}
