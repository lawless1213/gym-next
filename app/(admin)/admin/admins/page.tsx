import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminAdminsPage } from "@/components/admin/admins/AdminAdminsPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("nav.admins")} · ${t("meta.title")}` };
}

export default function Page() {
  return <AdminAdminsPage />;
}
