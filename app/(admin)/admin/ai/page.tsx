import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminAiPage } from "@/components/admin/ai/AdminAiPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("nav.ai")} · ${t("meta.title")}` };
}

export default function Page() {
  return <AdminAiPage />;
}
