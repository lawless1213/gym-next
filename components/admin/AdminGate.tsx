"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuth } from "@/hooks/useAuth";
import { checkAdminAccess } from "@/lib/server/actions/admin";
import { buttonVariants } from "@/components/shared/Button";
import { reportError } from "@/lib/monitoring";
import { AdminActions } from "./AdminActions";
import { AdminShell } from "./AdminShell";
import { AnimatePresence } from "motion/react";
import LoadingScreen from "@/components/widgets/LoadingScreen";

/** `invalid`: the server couldn't verify the session at all (expired, or a server setup problem), not "no rights". */
type Access = "checking" | "granted" | "forbidden" | "invalid";

/**
 * Shows the admin UI only to accounts with the `admin` claim (checked on the server).
 * UX only: every admin server action re-checks with requireAdmin.
 */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("admin");
  const { user, loading } = useAuth();
  const [access, setAccess] = useState<{ uid: string; value: Access } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // Fresh token: a claim granted with `pnpm admin:set` shows up without signing out.
    user
      .getIdToken(true)
      .then(checkAdminAccess)
      .then((result) => {
        if (!cancelled) {
          setAccess({
            uid: user.uid,
            value: result.ok ? "granted" : result.error === "INVALID_SESSION" ? "invalid" : "forbidden",
          });
        }
      })
      .catch((error: unknown) => {
        reportError(error, "admin access check failed");
        if (!cancelled) setAccess({ uid: user.uid, value: "invalid" });
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const status: Access | "signedOut" = loading
    ? "checking"
    : !user
      ? "signedOut"
      : access?.uid === user.uid
        ? access.value
        : "checking";

  // Same loading screen as the app (AppShell): it fades out over the page once access is known.
  return (
    <AnimatePresence mode="sync">
      {status === "checking" ? (
        <LoadingScreen key="loading" />
      ) : status === "granted" ? (
        <AdminShell key="admin">{children}</AdminShell>
      ) : (
        <main
          key="gate"
          className="relative flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="absolute top-4 right-4">
            <AdminActions />
          </div>
          {status === "signedOut" ? (
            <>
              <p className="text-foreground">{t("signInRequired")}</p>
              <Link
                href="/home?auth=login"
                className={buttonVariants()}>
                {t("signIn")}
              </Link>
            </>
          ) : (
            <>
              <p className="text-foreground">{t(status === "invalid" ? "sessionError" : "forbidden")}</p>
              {/* Which account this is: with several sign-in methods one email can be two accounts (two uids). */}
              {user && (
                <p className="max-w-full text-xs break-all text-muted-foreground select-all">
                  {t("signedInAs", { email: user.email ?? "—", uid: user.uid })}
                </p>
              )}
              <Link
                href="/home"
                className={buttonVariants({ variant: "secondary" })}>
                {t("backToApp")}
              </Link>
            </>
          )}
        </main>
      )}
    </AnimatePresence>
  );
}
