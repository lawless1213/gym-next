import {
  IconBarbell,
  IconCreditCard,
  IconLayoutDashboard,
  IconShieldLock,
  IconSparkles,
  IconUsers,
} from "@tabler/icons-react";

/** Admin sections (roadmap Stage 5). `key` is used for `admin.nav.<key>` and `admin.pages.<key>` messages. */
export const ADMIN_SECTIONS = [
  { key: "overview", href: "/admin", icon: IconLayoutDashboard },
  { key: "users", href: "/admin/users", icon: IconUsers },
  { key: "subscriptions", href: "/admin/subscriptions", icon: IconCreditCard },
  { key: "catalog", href: "/admin/catalog", icon: IconBarbell },
  { key: "ai", href: "/admin/ai", icon: IconSparkles },
  { key: "admins", href: "/admin/admins", icon: IconShieldLock },
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number]["key"];
