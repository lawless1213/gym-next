// Shapes and pure helpers of the admin "Admins" section (roadmap 5.5): the admin list and the audit log. No Firebase
// imports: used by the server actions (lib/server/actions/admin/admins.ts), the audit log writer and the admin UI.

/** Every action the audit log records (lib/server/admin/log.ts). */
export const ADMIN_ACTIONS = [
  "subscription.grant",
  "subscription.extend",
  "subscription.cancel",
  "ai.resetDaily",
  "ai.restoreFreeTries",
  "ai.limits",
  "access.grantAdmin",
  "access.revokeAdmin",
  "access.disable",
  "access.enable",
  "account.delete",
  "catalog.create",
  "catalog.update",
  "catalog.status",
] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

/** Log filter groups: the part of the action before the dot. Stored on every entry as `type`, so it can be queried. */
export const ADMIN_LOG_TYPES = ["subscription", "ai", "access", "account", "catalog"] as const;
export type AdminLogType = (typeof ADMIN_LOG_TYPES)[number];

export function adminLogType(action: string): AdminLogType | null {
  const prefix = action.split(".")[0];
  return (ADMIN_LOG_TYPES as readonly string[]).includes(prefix) ? (prefix as AdminLogType) : null;
}

export const ADMIN_LOG_PAGE_SIZE = 50;

/** Who granted admin rights: another admin (from the panel), the `pnpm admin:set` script, or unknown (older grants). */
export type AdminGrantedBy = { kind: "admin"; uid: string; email: string | null } | { kind: "script" } | null;

export type AdminListRow = {
  uid: string;
  email: string | null;
  displayName: string | null;
  since: number | null;
  grantedBy: AdminGrantedBy;
  /** The `admin` claim in Auth. False while the index says admin but the claim is gone (or the reverse was fixed). */
  hasClaim: boolean;
};

/** `account.adminGrantedBy` as stored: a uid, the string "script", or nothing. */
export function toGrantedBy(value: unknown, emails: Map<string, string | null>): AdminGrantedBy {
  if (value === "script") return { kind: "script" };
  if (typeof value === "string" && value) return { kind: "admin", uid: value, email: emails.get(value) ?? null };
  return null;
}

export type AdminLogTarget =
  { kind: "user"; uid: string; email: string | null } | { kind: "exercise"; id: string; name: string | null } | null;

export type AdminLogDetails = Record<string, string | number | boolean | null>;

export type AdminLogEntry = {
  id: string;
  createdAt: number | null;
  adminUid: string;
  adminEmail: string | null;
  action: string;
  /** Known actions get readable text in the UI; anything else is shown as the raw action. */
  known: boolean;
  target: AdminLogTarget;
  details: AdminLogDetails;
};

/** Only flat primitive details are kept (that is all logAdminAction writes). */
export function toLogDetails(value: unknown): AdminLogDetails {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      ([, v]) => v === null || ["string", "number", "boolean"].includes(typeof v),
    ),
  ) as AdminLogDetails;
}

export const isKnownAction = (action: string): action is AdminAction =>
  (ADMIN_ACTIONS as readonly string[]).includes(action);

/** The user filter accepts an email or a uid (also a deleted user's uid, which only the log still knows). */
export function parseUserFilter(raw: string): { email: string } | { uid: string } | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.includes("@")) return { email: value.toLowerCase() };
  return /^[A-Za-z0-9_-]{6,128}$/.test(value) ? { uid: value } : null;
}
