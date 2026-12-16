"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/form/Input";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import { useAdminAiLimits, useSaveAiLimits } from "@/hooks/admin/useAdminAi";
import { AI_LIMIT_BOUNDS, DEFAULT_AI_LIMITS, aiLimitsSchema, type AiLimits } from "@/lib/config/aiLimits";

type Field = keyof AiLimits;
const FIELDS: Field[] = ["premiumDaily", "freeTries"];

/** Edits `config/ai` (roadmap 5.4): Premium requests per day and free tries for new accounts. */
export function AiLimitsForm() {
  const t = useTranslations("admin.ai.limits");
  const { limits, isLoading } = useAdminAiLimits();
  // Text drafts per field; null = untouched, show the stored value.
  const [draft, setDraft] = useState<Record<Field, string | null>>({ premiumDaily: null, freeTries: null });
  const save = useSaveAiLimits(t("done"));

  const value = (f: Field) => draft[f] ?? String(limits[f]);
  const parsed = aiLimitsSchema.safeParse({
    premiumDaily: Number(value("premiumDaily")),
    freeTries: Number(value("freeTries")),
  });
  const fieldError = (f: Field) => {
    const n = Number(value(f));
    const { min, max } = AI_LIMIT_BOUNDS[f];
    return value(f).trim() === "" || !Number.isInteger(n) || n < min || n > max ? t("range", { min, max }) : undefined;
  };
  const changed = parsed.success && FIELDS.some((f) => parsed.data[f] !== limits[f]);

  return (
    <form
      aria-labelledby="ai-limits-title"
      className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-border"
      onSubmit={(e) => {
        e.preventDefault();
        if (!parsed.success || !changed) return;
        save.mutate(parsed.data, { onSuccess: () => setDraft({ premiumDaily: null, freeTries: null }) });
      }}>
      <h2
        id="ai-limits-title"
        className="text-base font-bold text-foreground">
        {t("title")}
      </h2>
      {isLoading ? (
        <SkeletonBone
          height={160}
          br={8}
        />
      ) : (
        <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-1">
          {FIELDS.map((f) => (
            <Input
              key={f}
              input={{
                id: `ai-limit-${f}`,
                type: "text",
                inputMode: "numeric",
                label: t(`${f}.label`),
                value: value(f),
                onChange: (e) => setDraft((d) => ({ ...d, [f]: e.target.value.replace(/[^0-9]/g, "") })),
                error: fieldError(f),
                "aria-describedby": `ai-limit-${f}-hint`,
              }}
            />
          ))}
        </div>
      )}
      <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
        {FIELDS.map((f) => (
          <li
            key={f}
            id={`ai-limit-${f}-hint`}>
            {t(`${f}.hint`, { value: DEFAULT_AI_LIMITS[f] })}
          </li>
        ))}
        <li>{t("cache")}</li>
      </ul>
      <Button
        type="submit"
        disabled={isLoading || !changed || save.isPending}>
        {t("save")}
      </Button>
    </form>
  );
}
