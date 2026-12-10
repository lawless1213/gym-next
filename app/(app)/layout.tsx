import { Suspense } from "react";
import { AuthProvider } from "@/providers/AuthProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { UserPreferencesProvider } from "@/providers/UserPreferencesProvider";
import { ModalProvider } from "@/components/modals/ModalProvider";
import { TooltipProvider } from "@/components/shared/Tooltip";
import AppShell from "@/components/widgets/AppShell";
import { AuthQueryOpener } from "@/components/auth/AuthQueryOpener";

// The app itself (/home, /library, /history, /stats, /settings, /auth/action): client-side data with the
// Firebase client SDK, offline-first. The public landing page lives in app/(marketing).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <QueryProvider>
        <UserPreferencesProvider>
          <ModalProvider>
            <TooltipProvider delayDuration={200}>
              <AppShell>{children}</AppShell>
              <Suspense>
                <AuthQueryOpener />
              </Suspense>
            </TooltipProvider>
          </ModalProvider>
        </UserPreferencesProvider>
      </QueryProvider>
    </AuthProvider>
  );
}
