import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminUsersPage } from "@/components/admin/users/AdminUsersPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("nav.users")} · ${t("meta.title")}` };
}

export default function Page() {
  // AdminUsersPage reads ?uid= (the open card) with useSearchParams.
  return (
    <Suspense>
      <AdminUsersPage />
    </Suspense>
  );
}
