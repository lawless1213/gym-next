"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Tabs } from "@/components/shared/Tabs";
import { Input } from "@/components/shared/form/Input";
import { Button } from "@/components/shared/Button";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { useAuth } from "@/hooks/useAuth";
import { useAdminErrorMessage, useAdminUserList } from "@/hooks/admin/useAdminUsers";
import { ADMIN_USER_FILTERS, type AdminUserFilter } from "@/lib/admin/users";
import { UserRow } from "./UserRow";

const SEARCH_DELAY_MS = 300;

/**
 * Admin "Users" (roadmap 5.1): search, filters and an accordion of users. The open user lives in the URL
 * (`?uid=`), so only one card is open and a link opens it directly.
 */
export function AdminUsersPage() {
  const t = useTranslations("admin");
  const errorMessage = useAdminErrorMessage();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user: me } = useAuth();
  const openUid = searchParams.get("uid");

  const [filter, setFilter] = useState<AdminUserFilter>("all");
  // `?q=` pre-fills the search (links from other admin pages open a user this way, with `?uid=` for the card).
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [query, setQuery] = useState(() => (searchParams.get("q") ?? "").trim());

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [search]);

  const list = useAdminUserList(filter, query);
  const rows = list.data?.pages.flatMap((page) => page.rows) ?? [];

  const setOpen = (uid: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (uid) params.set("uid", uid);
    else params.delete("uid");
    const qs = params.toString();
    // History API instead of router.replace: Next keeps useSearchParams in sync without asking the server for the
    // page again (router.replace re-requested the RSC payload on every open/close).
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("nav.users")}</h1>
        <p className="text-sm text-muted-foreground sm:text-base">{t("users.description")}</p>
      </header>

      <Input
        input={{
          type: "search",
          placeholder: t("users.search"),
          "aria-label": t("users.search"),
          value: search,
          onChange: (e) => setSearch(e.target.value),
          withoutError: true,
          autoComplete: "off",
        }}
      />

      <Tabs
        items={ADMIN_USER_FILTERS.map((id) => ({ id, label: t(`users.filters.${id}`) }))}
        activeTab={filter}
        onChange={setFilter}
        tabsClasses="scrollbar-none overflow-x-auto">
        {list.isLoading ? (
          <div
            role="status"
            className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <SkeletonBone
                key={i}
                height={72}
                br={12}
              />
            ))}
          </div>
        ) : list.isError ? (
          <div className="flex flex-col items-start gap-3 rounded-xl bg-card p-5 ring-1 ring-border">
            <p className="text-sm text-destructive">{errorMessage(list.error)}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => list.refetch()}>
              {t("users.retry")}
            </Button>
          </div>
        ) : rows.length === 0 && !list.hasNextPage ? (
          <p className="rounded-xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-border">{t("users.empty")}</p>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <UserRow
                  key={row.uid}
                  row={row}
                  isMe={row.uid === me?.uid}
                  open={row.uid === openUid}
                  onToggle={() => setOpen(row.uid === openUid ? null : row.uid)}
                  onDeleted={() => setOpen(null)}
                />
              ))}
            </ul>
            {list.hasNextPage && (
              <Button
                type="button"
                variant="outline"
                className="self-center"
                disabled={list.isFetchingNextPage}
                onClick={() => list.fetchNextPage()}>
                {t("users.loadMore")}
              </Button>
            )}
          </>
        )}
      </Tabs>
    </div>
  );
}
