import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/widgets/Logo";
import { LandingActions } from "./LandingActions";

// Auth lives in the app (Firebase client SDK), so the buttons link into it and open the auth modal there
// (components/auth/AuthQueryOpener.tsx).
export function LandingHeader() {
  return (
    <header className="flex items-center justify-between gap-4 p-4 sm:px-6">
      <Link
        href="/"
        className="flex items-center gap-2"
        aria-label="NextForma">
        <LogoMark className="size-9" />
        <Wordmark className="text-lg max-sm:hidden" />
      </Link>
      <LandingActions />
    </header>
  );
}
