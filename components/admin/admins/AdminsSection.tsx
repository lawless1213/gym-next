"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/form/Input";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { useAuth } from "@/hooks/useAuth";
import { useAdminErrorMessage } from "@/hooks/admin/useAdminUsers";
import { useAdminList, useGrantAdmin, useRevokeAdmin } from "@/hooks/admin/useAdminAdmins";
import type { AdminListRow } from "@/lib/admin/admins";
import { ConfirmButton } from "../ConfirmButton";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Who has admin rights, and the form to grant them (roadmap 5.5). */
export function AdminsSection() {
  const t = useTranslations("admin.admins");
  const format = useFormatter();
  const errorMessage = useAdminErrorMessage();
  const { user: me } = useAuth();
  const admins = useAdminList();
  const revoke = useRevokeAdmin(t("done.revoked"));
  const grant = useGrantAdmin(t("done.granted"), t("add.notFound"));
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const emailValid = EMAIL.test(email.trim());

  const grantedBy = (row: AdminListRow) =>
    row.grantedBy === null
      ? "—"
      : row.grantedBy.kind === "script"
        ? t("list.script")
        : (row.grantedBy.email ?? row.grantedBy.uid.slice(0, 8));
  const since = (row: AdminListRow) => (row.since ? format.dateTime(row.since, { dateStyle: "medium" }) : "");

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section
        aria-labelledby="admins-list-title"
        className="min-w-0 rounded-xl bg-card ring-1 ring-border">
        <h2
          id="admins-list-title"
          className="px-4 pt-4 pb-2 text-base font-bold text-foreground">
          {t("list.title")}
        </h2>
        {admins.isLoading ? (
          <div
            role="status"
            className="flex flex-col gap-2 p-4 pt-0">
            {[0, 1].map((i) => (
              <SkeletonBone
                key={i}
                height={44}
                br={8}
              />
            ))}
          </div>
        ) : admins.isError ? (
          <p className="p-4 pt-0 text-sm text-destructive">{errorMessage(admins.error)}</p>
        ) : (
          <ul className="flex flex-col">
            {(admins.data ?? []).map((row) => {
              const isMe = row.uid === me?.uid;
              return (
                <li
                  key={row.uid}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 px-4 py-3">
                  <div className="flex min-w-0 flex-[1_1_16rem] flex-col">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-semibold text-foreground">{row.email ?? row.uid}</span>
                      {isMe && (
                        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                          {t("list.you")}
                        </span>
                      )}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {row.since
                        ? t("list.meta", { by: grantedBy(row), since: since(row) })
                        : t("list.metaBy", { by: grantedBy(row) })}
                    </span>
                    {!row.hasClaim && <span className="text-xs text-amber-500">{t("list.noClaim")}</span>}
                  </div>
                  {!isMe && (
                    <ConfirmButton
                      label={t("list.revoke")}
                      question={t("list.confirmRevoke", { email: row.email ?? row.uid })}
                      disabled={revoke.isPending}
                      tone="danger"
                      onConfirm={() => revoke.mutate(row.uid)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <form
        aria-labelledby="admins-add-title"
        className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border"
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!emailValid) return;
          grant.mutate(email.trim(), { onSuccess: () => (setEmail(""), setTouched(false)) });
        }}>
        <h2
          id="admins-add-title"
          className="text-base font-bold text-foreground">
          {t("add.title")}
        </h2>
        <Input
          input={{
            type: "email",
            label: t("add.email"),
            placeholder: "name@example.com",
            value: email,
            autoComplete: "off",
            onChange: (e) => setEmail(e.target.value),
            onBlur: () => setTouched(true),
            error: touched && email && !emailValid ? t("add.invalid") : undefined,
          }}
        />
        <p className="text-xs text-muted-foreground">{t("add.hint")}</p>
        <Button
          type="submit"
          disabled={grant.isPending || !email.trim()}>
          {t("add.submit")}
        </Button>
      </form>
    </div>
  );
}
