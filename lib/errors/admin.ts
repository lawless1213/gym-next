/**
 * Error codes returned by admin server actions (lib/server/actions/admin/*).
 * Like AI errors, the server never returns human text: the client translates `admin.errors.<CODE>`.
 */
export const ADMIN_ERROR_CODES = [
  "INVALID_SESSION", // ID token missing/expired/revoked — sign in again
  "FORBIDDEN", // signed in, but no `admin` claim
  "INVALID_INPUT", // arguments failed zod validation
  "NOT_FOUND", // no such user
  "SELF_ACTION", // not allowed on your own account (revoke admin, block, delete)
  "FAILED", // anything else (reported to Sentry)
] as const;

export type AdminErrorCode = (typeof ADMIN_ERROR_CODES)[number];

export type AdminResult<T = undefined> = T extends undefined
  ? { ok: true } | { ok: false; error: AdminErrorCode }
  : { ok: true; data: T } | { ok: false; error: AdminErrorCode };
