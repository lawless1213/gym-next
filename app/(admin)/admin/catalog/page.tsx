import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminCatalogPage } from "@/components/admin/catalog/AdminCatalogPage";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("nav.catalog")} · ${t("meta.title")}` };
}

export default function Page() {
  // AdminCatalogPage reads ?id= (the open exercise) with useSearchParams.
  return (
    <Suspense>
      <AdminCatalogPage />
    </Suspense>
  );
}
