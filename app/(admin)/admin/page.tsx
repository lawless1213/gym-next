import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminOverviewPage } from "@/components/admin/overview/AdminOverviewPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("nav.overview")} · ${t("meta.title")}` };
}

export default function Page() {
  return <AdminOverviewPage />;
}
