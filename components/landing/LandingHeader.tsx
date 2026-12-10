import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogoMark, Wordmark } from "@/components/widgets/Logo";
import { buttonVariants } from "@/components/shared/Button";

// Auth lives in the app (Firebase client SDK), so the buttons link into it and open the auth modal there
// (components/auth/AuthQueryOpener.tsx).
export async function LandingHeader() {
  const t = await getTranslations("landing.header");

  return (
    <header className="flex items-center justify-between gap-4 p-4 sm:px-6">
      <Link
        href="/"
        className="flex items-center gap-2"
        aria-label="NextForma">
        <LogoMark className="size-9" />
        <Wordmark className="text-lg max-sm:hidden" />
      </Link>

      <nav className="flex items-center gap-2">
        <Link
          href="/home?auth=login"
          className={buttonVariants({ variant: "outline" })}>
          {t("login")}
        </Link>
        <Link
          href="/home?auth=register"
          className={buttonVariants()}>
          {t("register")}
        </Link>
      </nav>
    </header>
  );
}
