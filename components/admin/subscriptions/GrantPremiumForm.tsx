"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/form/Input";
import { Select } from "@/components/shared/form/Select";
import { useGrantPremiumByEmail } from "@/hooks/admin/useAdminSubscriptions";
import { PREMIUM_PERIODS, PREMIUM_REASONS, type PremiumReason } from "@/lib/admin/subscriptions";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Grant (or extend) Premium for an existing account by email. Same rules as the user card. */
export function GrantPremiumForm() {
  const t = useTranslations("admin.subscriptions.grant");
  const tCard = useTranslations("admin.users.card");
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [period, setPeriod] = useState<(typeof PREMIUM_PERIODS)[number]>("30");
  const [reason, setReason] = useState<PremiumReason>("tester");
  const grant = useGrantPremiumByEmail((extended) => t(extended ? "doneExtend" : "done"), t("notFound"));
  const emailValid = EMAIL.test(email.trim());

  return (
    <form
      aria-labelledby="grant-premium-title"
      className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-border"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!emailValid) return;
        grant.mutate(
          { email: email.trim(), days: Number(period), note: reason },
          { onSuccess: () => (setEmail(""), setTouched(false)) },
        );
      }}>
      <h2
        id="grant-premium-title"
        className="text-base font-bold text-foreground">
        {t("title")}
      </h2>
      <Input
        input={{
          type: "email",
          label: t("email"),
          placeholder: "name@example.com",
          value: email,
          autoComplete: "off",
          onChange: (e) => setEmail(e.target.value),
          onBlur: () => setTouched(true),
          error: touched && email && !emailValid ? t("invalid") : undefined,
        }}
      />
      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 text-sm font-medium text-foreground">{t("period")}</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {PREMIUM_PERIODS.map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={period === p ? "default" : "secondary"}
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}>
              {tCard(`periods.${p}`)}
            </Button>
          ))}
        </div>
      </fieldset>
      <Select
        input={{
          label: t("reason"),
          searchable: false,
          value: reason,
          onChange: (value) => setReason(value as PremiumReason),
          options: PREMIUM_REASONS.map((r) => ({ value: r, label: tCard(`reasons.${r}`) })),
        }}
      />
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
      <Button
        type="submit"
        disabled={grant.isPending || !email.trim()}>
        {t("submit")}
      </Button>
    </form>
  );
}
