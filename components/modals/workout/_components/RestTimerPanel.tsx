"use client";

import { useLocale, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { IconAdjustmentsHorizontal, IconBell } from "@tabler/icons-react";
import { Button } from "@/components/shared/Button";
import { getLocalizedText, type Locale, type LocalizedText } from "@/types/common";
import { REST_STEP, formatRestClock, remainingShare, type SetRef } from "@/lib/domain/restTimer";
import type { RestTimer } from "@/hooks/workout/useRestTimer";

const RING_R = 30;
const RING_C = 2 * Math.PI * RING_R;

type Props = {
  timer: RestTimer;
  exercises: { id: string; name: LocalizedText }[];
  onOpenSettings: () => void;
};

/** The rest countdown above the "Finish" button: a ring, ±15 s and skip; turns lime with a nudge when time is up. */
export function RestTimerPanel({ timer, exercises, onOpenSettings }: Props) {
  const t = useTranslations("workout.rest");
  const locale = useLocale() as Locale;
  const { run, now, phase, adjust, dismiss } = timer;
  if (!run || phase === "idle") return null;

  const setLabel = (next: SetRef) => {
    const exercise = exercises.find((e) => e.id === next.exerciseId);
    return t("set", { exercise: exercise ? getLocalizedText(exercise.name, locale) : "", set: next.setIndex + 1 });
  };

  if (phase === "done") {
    return (
      <motion.div
        key="done"
        role="status"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-3 flex items-center gap-3 rounded-2xl bg-primary p-3 text-primary-foreground">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-primary">
          <IconBell
            aria-hidden
            className="size-5"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">{t("doneTitle")}</span>
          <span className="text-sm opacity-75">
            {[run.next && setLabel(run.next), t("over", { time: formatRestClock(now - run.endsAt, false) })]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <Button
          type="button"
          onClick={dismiss}
          className="bg-primary-foreground text-foreground hover:brightness-125">
          {t("ok")}
        </Button>
      </motion.div>
    );
  }

  const share = remainingShare(run, now);
  return (
    <motion.div
      key="running"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-3 flex flex-col gap-2.5 rounded-2xl bg-secondary p-3 ring-1 ring-border">
      <div className="flex items-center gap-3">
        <div
          role="timer"
          aria-label={t("remaining", { time: formatRestClock(run.endsAt - now) })}
          className="relative size-18 shrink-0">
          <svg
            aria-hidden
            viewBox="0 0 72 72"
            className="size-full -rotate-90">
            <circle
              cx="36"
              cy="36"
              r={RING_R}
              fill="none"
              strokeWidth="6"
              className="stroke-border"
            />
            <circle
              cx="36"
              cy="36"
              r={RING_R}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${RING_C * share} ${RING_C}`}
              className="stroke-primary transition-[stroke-dasharray] duration-200"
            />
          </svg>
          <span
            aria-hidden
            className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[15px] font-bold text-foreground tabular-nums">
              {formatRestClock(run.endsAt - now)}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {t("of", { time: formatRestClock(run.endsAt - run.startedAt) })}
            </span>
          </span>
        </div>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold text-foreground">{t("title")}</span>
          {run.next && (
            <span className="truncate text-sm text-muted-foreground">{t("next", { set: setLabel(run.next) })}</span>
          )}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={onOpenSettings}
          aria-label={t("settings")}>
          <IconAdjustmentsHorizontal className="size-5" />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => adjust(-REST_STEP)}
          aria-label={t("minusLabel", { seconds: REST_STEP })}>
          {t("minus", { seconds: REST_STEP })}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => adjust(REST_STEP)}
          aria-label={t("plusLabel", { seconds: REST_STEP })}>
          {t("plus", { seconds: REST_STEP })}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={dismiss}>
          {t("skip")}
        </Button>
      </div>
    </motion.div>
  );
}
