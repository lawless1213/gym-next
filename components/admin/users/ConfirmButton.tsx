"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";

type ConfirmButtonProps = {
  label: string;
  question: string;
  onConfirm: () => void;
  disabled?: boolean;
  tone?: "default" | "warning" | "danger";
};

/**
 * A button that asks inline before a risky action ("Are you sure? Yes / No"). The admin layout has no modal
 * stack, and an inline question keeps the context of the card it belongs to.
 */
export function ConfirmButton({ label, question, onConfirm, disabled, tone = "default" }: ConfirmButtonProps) {
  const t = useTranslations("admin.users.card.confirm");
  const [asking, setAsking] = useState(false);
  const toneClass = tone === "danger" ? "text-destructive" : tone === "warning" ? "text-amber-500" : undefined;

  if (!asking) {
    return (
      <Button
        type="button"
        variant="outline"
        className={toneClass}
        disabled={disabled}
        onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col gap-2 rounded-lg bg-secondary p-3">
      <p className="text-sm text-foreground">{question}</p>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant={tone === "danger" ? "destructive" : "default"}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}>
          {t("yes")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          autoFocus
          onClick={() => setAsking(false)}>
          {t("no")}
        </Button>
      </div>
    </div>
  );
}
