"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/form/Input";
import { Select } from "@/components/shared/form/Select";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { useAdminList, useAdminLog, type AdminLogFilters } from "@/hooks/admin/useAdminAdmins";
import { ADMIN_LOG_TYPES, parseUserFilter, type AdminLogEntry, type AdminLogType } from "@/lib/admin/admins";
import { useLogText } from "./useLogText";

const USER_DELAY_MS = 400;

/** Audit log (roadmap 5.5): newest first, filtered by type, admin and the user the action was about. */
export function LogSection() {
  const t = useTranslations("admin.admins.log");
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const text = useLogText();
  const admins = useAdminList();

  const [type, setType] = useState<AdminLogType | null>(null);
  const [adminUid, setAdminUid] = useState<string | null>(null);
  const [userInput, setUserInput] = useState("");
  const [user, setUser] = useState("");
  const userInvalid = userInput.trim() !== "" && parseUserFilter(userInput) === null;

  useEffect(() => {
    const id = setTimeout(() => setUser(parseUserFilter(userInput) ? userInput.trim() : ""), USER_DELAY_MS);
    return () => clearTimeout(id);
  }, [userInput]);

  const filters: AdminLogFilters = { type, adminUid, user };
  const log = useAdminLog(filters);
  const entries = log.data?.pages.flatMap((page) => page.entries) ?? [];

  const when = (entry: AdminLogEntry) =>
    entry.createdAt
      ? format.dateTime(entry.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "—";
  const who = (entry: AdminLogEntry) => entry.adminEmail ?? entry.adminUid.slice(0, 8);

  return (
    <section
      aria-labelledby="admin-log-title"
      className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border">
      <h2
        id="admin-log-title"
        className="text-base font-bold text-foreground">
        {t("title")}
      </h2>

      <div className="grid gap-2 sm:grid-cols-3">
        <Select
          input={{
            ariaLabel: t("type"),
            searchable: false,
            value: type ?? "",
            onChange: (value) => setType((value || null) as AdminLogType | null),
            options: [
              { value: "", label: t("typeAll") },
              ...ADMIN_LOG_TYPES.map((v) => ({ value: v, label: t(`types.${v}`) })),
            ],
          }}
        />
        <Select
          input={{
            ariaLabel: t("admin"),
            searchable: false,
            value: adminUid ?? "",
            onChange: (value) => setAdminUid(value || null),
            options: [
              { value: "", label: t("adminAll") },
              ...(admins.data ?? []).map((a) => ({ value: a.uid, label: a.email ?? a.uid })),
            ],
          }}
        />
        <Input
          input={{
            type: "search",
            placeholder: t("user"),
            "aria-label": t("user"),
            value: userInput,
            onChange: (e) => setUserInput(e.target.value),
            autoComplete: "off",
            error: userInvalid ? t("userInvalid") : undefined,
            withoutError: !userInvalid,
          }}
        />
      </div>

      {log.isLoading ? (
        <div
          role="status"
          className="flex flex-col gap-1">
          {Array.from({ length: 5 }, (_, i) => (
            <SkeletonBone
              key={i}
              height={44}
              br={8}
            />
          ))}
        </div>
      ) : log.isError ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-destructive">{errorMessage(log.error)}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => log.refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          {/* md+: a table; phones: two-line items. */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th
                    scope="col"
                    className="h-9 w-[16%] border-b border-border px-2 font-semibold">
                    {t("when")}
                  </th>
                  <th
                    scope="col"
                    className="w-[22%] border-b border-border px-2 font-semibold">
                    {t("who")}
                  </th>
                  <th
                    scope="col"
                    className="w-[24%] border-b border-border px-2 font-semibold">
                    {t("action")}
                  </th>
                  <th
                    scope="col"
                    className="border-b border-border px-2 font-semibold">
                    {t("what")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const what = [text.target(entry), text.details(entry)].filter(Boolean).join(" · ");
                  return (
                    <tr
                      key={entry.id}
                      className="[&:last-child>*]:border-b-0">
                      <td className="h-11 border-b border-border/60 px-2 text-xs whitespace-nowrap text-muted-foreground">
                        {when(entry)}
                      </td>
                      <td className="border-b border-border/60 px-2">
                        <span
                          className="block truncate text-muted-foreground"
                          title={who(entry)}>
                          {who(entry)}
                        </span>
                      </td>
                      <th
                        scope="row"
                        className="border-b border-border/60 px-2 text-left font-semibold text-foreground">
                        <span className="block truncate">{text.action(entry)}</span>
                      </th>
                      <td className="border-b border-border/60 px-2">
                        <span
                          className="block truncate text-muted-foreground"
                          title={what}>
                          {what}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col md:hidden">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-0.5 border-b border-border/60 py-2 last:border-b-0">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{text.action(entry)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{when(entry)}</span>
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {[text.target(entry), text.details(entry)].filter(Boolean).join(" · ")}
                </span>
                <span className="truncate text-xs text-muted-foreground">{t("by", { admin: who(entry) })}</span>
              </li>
            ))}
          </ul>
          {log.hasNextPage && (
            <Button
              type="button"
              variant="outline"
              className="self-center"
              disabled={log.isFetchingNextPage}
              onClick={() => log.fetchNextPage()}>
              {t("loadMore")}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
