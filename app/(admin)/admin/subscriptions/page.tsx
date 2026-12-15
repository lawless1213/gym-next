import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminSubscriptionsPage } from "@/components/admin/subscriptions/AdminSubscriptionsPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("nav.subscriptions")} · ${t("meta.title")}` };
}

export default function Page() {
  return <AdminSubscriptionsPage />;
}
