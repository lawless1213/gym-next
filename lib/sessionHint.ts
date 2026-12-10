// "Signed in on this device" hint for proxy.ts: a signed-in user who opens the landing page (/) goes straight to
// /home without the landing flashing first. Firebase Auth lives only in the browser, so the server can't know.
// UX only, NOT auth: anyone can set it, and it grants nothing (data access is still checked by Firestore rules and
// server actions).

export const SESSION_HINT_COOKIE = "nf_session";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Browser only. Call on every auth state change. */
export function setSessionHint(signedIn: boolean) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = signedIn
    ? `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`
    : `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}
