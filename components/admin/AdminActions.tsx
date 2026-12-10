"use client";

import { TooltipProvider } from "@/components/shared/Tooltip";
import { LanguageToggle } from "@/components/widgets/Header/ui/LanguageToggle";
import { ThemeToggle } from "@/components/widgets/Header/ui/ThemeToggle";

// Theme and language like on the landing page: no app providers here (admin layout has only AuthProvider),
// so the choices live in localStorage (theme) and the locale cookie, and the tooltips need their own provider.
export function AdminActions() {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex gap-1">
        <ThemeToggle />
        <LanguageToggle />
      </div>
    </TooltipProvider>
  );
}
