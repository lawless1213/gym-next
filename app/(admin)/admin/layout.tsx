import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthProvider } from "@/providers/AuthProvider";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminProviders } from "@/components/admin/AdminProviders";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.meta");
  return { title: t("title"), robots: { index: false, follow: false } };
}

// Admin panel (roadmap 3.14): own layout without AppShell. Only auth is needed; admin data comes from server actions
// guarded by requireAdmin (lib/server/auth/requireAdmin.ts), never from client Firestore reads.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AdminProviders>
        <AdminGate>{children}</AdminGate>
      </AdminProviders>
    </AuthProvider>
  );
}
