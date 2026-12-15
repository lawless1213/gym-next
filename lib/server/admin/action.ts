import "server-only";
import type { z } from "zod";
import { requireAdmin } from "@/lib/server/auth/requireAdmin";
import { reportError } from "@/lib/monitoring";
import type { AdminErrorCode } from "@/lib/errors/admin";

/** Thrown inside an admin action to answer with a specific code instead of FAILED. */
export class AdminActionError extends Error {
  constructor(public code: AdminErrorCode) {
    super(code);
  }
}

export function isAuthNotFound(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "auth/user-not-found";
}

/**
 * requireAdmin + input validation + error mapping, shared by every admin server action (lib/server/actions/admin/*).
 * Firestore rules don't apply to the Admin SDK, so these checks are the only protection.
 */
export async function adminAction<I, T>(
  idToken: string,
  schema: z.ZodType<I>,
  input: unknown,
  run: (adminUid: string, input: I) => Promise<T>,
): Promise<{ ok: true; data: T } | { ok: false; error: AdminErrorCode }> {
  const access = await requireAdmin(idToken);
  if (!access.ok) return { ok: false, error: access.error };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "INVALID_INPUT" };

  try {
    return { ok: true, data: await run(access.uid, parsed.data) };
  } catch (error) {
    if (error instanceof AdminActionError) return { ok: false, error: error.code };
    if (isAuthNotFound(error)) return { ok: false, error: "NOT_FOUND" };
    reportError(error, "admin action failed");
    return { ok: false, error: "FAILED" };
  }
}
