"use server";

import { requireAdmin, type AdminCheck } from "@/lib/server/auth/requireAdmin";

/** Used by the /admin gate to decide what to show. Admin data actions must call `requireAdmin` themselves. */
export async function checkAdminAccess(idToken: string): Promise<AdminCheck> {
  return requireAdmin(idToken);
}
