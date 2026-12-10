import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LandingPage } from "@/components/landing/LandingPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  // Absolute: the landing is the brand page, no "· NextForma" suffix from the root template.
  return { title: { absolute: t("meta.title") }, description: t("meta.description") };
}

export default function Page() {
  return <LandingPage />;
}
