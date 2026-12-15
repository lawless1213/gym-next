// `users/{uid}.account`: a server-written copy of Auth data the admin panel searches and filters by
// (Auth itself can't search by part of an email or filter by claims). Written by initUserDoc on every
// sign-in and by admin actions; protected in firestore.rules like `subscribed`. Auth stays the source of
// truth for sign-in and the `admin` claim for access — this is only an index.

export type UserAccountIndex = {
  email: string | null;
  /** Lower-cased email for prefix search (`>= q`, `< q + ""`). */
  emailLower: string | null;
  role: "admin" | null;
  disabled: boolean;
};

export function accountIndexFrom(user: {
  email?: string | null;
  admin?: unknown;
  disabled?: boolean;
}): UserAccountIndex {
  const email = user.email?.trim() || null;
  return {
    email,
    emailLower: email ? email.toLowerCase() : null,
    role: user.admin === true ? "admin" : null,
    disabled: user.disabled === true,
  };
}

/** Normalises a search query the same way `emailLower` is stored. */
export function normalizeEmailQuery(query: string): string {
  return query.trim().toLowerCase();
}
