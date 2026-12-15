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

type Access = "checking" | "granted" | "forbidden";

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
        if (!cancelled) setAccess({ uid: user.uid, value: result.ok ? "granted" : "forbidden" });
      })
      .catch((error: unknown) => {
        reportError(error, "admin access check failed");
        if (!cancelled) setAccess({ uid: user.uid, value: "forbidden" });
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
              <p className="text-foreground">{t("forbidden")}</p>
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
