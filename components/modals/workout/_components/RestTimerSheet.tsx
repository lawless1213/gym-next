"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { Switch } from "@/components/shared/form/Switch";
import { usePopoverLayer } from "@/components/shared/PopoverLayer";
import { REST_PRESETS, formatRestClock, withExerciseRest, type RestSettings } from "@/lib/domain/restTimer";

type Props = {
  open: boolean;
  onClose: () => void;
  settings: RestSettings;
  onChange: (next: RestSettings) => void;
  /** The exercise whose own rest can be set here (the current one), or null. */
  exercise: { id: string; name: string } | null;
};

/**
 * Rest timer settings as a bottom sheet over the workout. Changes save at once (users/{uid}.restTimer); a running
 * rest keeps its length. Portals into the modal's popover layer, so it stays inside the dialog's focus trap.
 */
export function RestTimerSheet({ open, onClose, settings, onChange, exercise }: Props) {
  const t = useTranslations("workout.rest");
  const layer = usePopoverLayer();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  const duration = useRestDuration();
  const own = exercise ? settings.perExercise[exercise.id] : undefined;

  const chip = (label: string, active: boolean, onClick: () => void) => (
    <Button
      key={label}
      type="button"
      size="sm"
      variant={active ? "default" : "secondary"}
      aria-pressed={active}
      onClick={onClick}
      className="h-9 px-2">
      {label}
    </Button>
  );

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="rest-sheet"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-60 flex items-end justify-center bg-black/60">
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              // Close the sheet, not the workout modal (ModalWrapper skips prevented Escapes).
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            className="flex max-h-[90dvh] w-[600px] max-w-screen flex-col gap-4 overflow-y-auto rounded-t-3xl bg-card p-4 pb-6 shadow-xl outline-none">
            <span
              aria-hidden
              className="h-1 w-10 self-center rounded-full bg-border"
            />
            <h2
              id={titleId}
              className="text-lg font-bold text-foreground">
              {t("sheetTitle")}
            </h2>

            <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
              <legend className="mb-2 text-sm text-muted-foreground">{t("default")}</legend>
              <div className="grid grid-cols-5 gap-1.5">
                {REST_PRESETS.map((s) =>
                  chip(duration(s), settings.seconds === s, () => onChange({ ...settings, seconds: s })),
                )}
              </div>
            </fieldset>

            {exercise && (
              <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
                <legend className="mb-2 text-sm text-muted-foreground">
                  {t("forExercise", { exercise: exercise.name })}
                </legend>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {chip(t("useDefault"), own === undefined, () =>
                    onChange(withExerciseRest(settings, exercise.id, null)),
                  )}
                  {REST_PRESETS.map((s) =>
                    chip(duration(s), own === s, () => onChange(withExerciseRest(settings, exercise.id, s))),
                  )}
                </div>
              </fieldset>
            )}

            <div className="flex flex-col divide-y divide-border border-t border-border">
              <Switch
                checked={settings.autoStart}
                onChange={(autoStart) => onChange({ ...settings, autoStart })}
                label={t("autoStart")}
                description={t("autoStartHint")}
              />
              <Switch
                checked={settings.sound}
                onChange={(sound) => onChange({ ...settings, sound })}
                label={t("sound")}
                description={t("soundHint")}
              />
              <Switch
                checked={settings.vibrate}
                onChange={(vibrate) => onChange({ ...settings, vibrate })}
                label={t("vibrate")}
                description={t("vibrateHint")}
              />
            </div>

            <Button
              type="button"
              size="lg"
              onClick={onClose}>
              {t("done")}
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    layer ?? document.body,
  );
}

/** "30 с", "2 хв", "1:30": a rest length for buttons and chips. */
export function useRestDuration() {
  const t = useTranslations("workout.rest");
  return (s: number) =>
    s < 60 ? t("seconds", { n: s }) : s % 60 === 0 ? t("minutes", { n: s / 60 }) : formatRestClock(s * 1000);
}
