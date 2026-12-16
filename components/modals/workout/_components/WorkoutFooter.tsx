"use client";

import type { ReactNode } from "react";
import { IconChecks } from "@tabler/icons-react";
import { Button } from "@/components/shared/Button";
import { useTranslations } from "next-intl";

interface WorkoutFooterProps {
  completedSets: number;
  totalSets: number;
  onFinish: () => void;
  /** Shown above the button (the rest timer). */
  children?: ReactNode;
}

export function WorkoutFooter({ completedSets, totalSets, onFinish, children }: WorkoutFooterProps) {
  const t = useTranslations("workout.modal");

  return (
    <div className="sticky bottom-0 bg-card p-4">
      {children}
      <Button
        onClick={onFinish}
        className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
        size="lg"
        disabled={completedSets === 0}>
        <IconChecks className="h-5 w-5" />
        {t("submit")} ({completedSets}/{totalSets} sets)
      </Button>
    </div>
  );
}
