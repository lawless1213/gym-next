"use client";

import { useId, useState } from "react";
import { WorkoutSet } from "@/types";
import { cn } from "@/lib/utils";
import { IconCheck, IconMinus, IconPlus } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import {
  formatNumberText,
  parseNumberText,
  sanitizeNumberText,
  stepNumber,
  type NumberInputKind,
} from "@/lib/domain/numberInput";

/** Weight step per unit: 2.5 kg or 5 lb (smallest common plate pair). */
const WEIGHT_STEP = { kg: 2.5, lb: 5 } as const;

// Visual size stays 32 px; the invisible ::after extends the hit area to 44 px.
const STEP_BUTTON_CLASS = "relative after:absolute after:-inset-1.5";

interface SetInputProps {
  set: WorkoutSet;
  setNumber: number;
  onUpdate: (updates: Partial<WorkoutSet>) => void;
  onComplete: () => void;
}

export function SetInput({ set, setNumber, onUpdate, onComplete }: SetInputProps) {
  const { params } = useUserPreferences();
  const t = useTranslations("workout.modal.exercise");
  const tMeasurement = useTranslations("components.measurement");

  const handleComplete = () => {
    const newCompleted = !set.completed;
    onUpdate({ completed: newCompleted });
    if (newCompleted) onComplete();
  };

  return (
    <div
      role="group"
      aria-label={t("setLabel", { number: setNumber })}
      className={cn(
        "flex items-center gap-2 rounded-xl p-3 transition-all",
        set.completed ? "bg-primary/10 ring-1 ring-primary/30" : "bg-secondary",
      )}>
      <div
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-bold text-muted-foreground">
        {setNumber}
      </div>

      <NumberStepper
        kind="decimal"
        label={t("weight")}
        value={set.weight}
        step={WEIGHT_STEP[params.weight]}
        placeholder={tMeasurement(params.weight)}
        disabled={set.completed}
        decreaseLabel={t("decreaseWeight")}
        increaseLabel={t("increaseWeight")}
        onChange={(weight) => onUpdate({ weight })}
      />

      <NumberStepper
        kind="integer"
        label={t("reps")}
        value={set.reps}
        step={1}
        placeholder="#"
        disabled={set.completed}
        decreaseLabel={t("decreaseReps")}
        increaseLabel={t("increaseReps")}
        onChange={(reps) => onUpdate({ reps })}
      />

      {/* Weight 0 is valid (bodyweight exercises); a set needs at least one rep. */}
      <Button
        onClick={handleComplete}
        disabled={!set.reps}
        variant={set.completed ? "default" : "ghost"}
        size="icon-xl"
        aria-pressed={set.completed}
        aria-label={t("completeSet")}>
        <IconCheck className="size-5" />
      </Button>
    </div>
  );
}

interface NumberStepperProps {
  kind: NumberInputKind;
  label: string;
  value: number;
  step: number;
  placeholder: string;
  disabled: boolean;
  decreaseLabel: string;
  increaseLabel: string;
  onChange: (value: number) => void;
}

/**
 * − [field] + for one number. The field keeps the raw text while typing ("62,", "62.") and reports the parsed
 * number on every change; the text is normalised on blur and after a step.
 */
function NumberStepper({
  kind,
  label,
  value,
  step,
  placeholder,
  disabled,
  decreaseLabel,
  increaseLabel,
  onChange,
}: NumberStepperProps) {
  const id = useId();
  const [text, setText] = useState(() => formatNumberText(value));
  const [prevValue, setPrevValue] = useState(value);

  // The set changed from outside (draft restored, "Start over"): show the new value unless the text already means it.
  if (value !== prevValue) {
    setPrevValue(value);
    if (parseNumberText(text, kind) !== value) setText(formatNumberText(value));
  }

  const handleStep = (delta: number) => {
    const next = stepNumber(parseNumberText(text, kind), delta);
    setText(formatNumberText(next));
    onChange(next);
  };

  return (
    <div className="flex flex-1 flex-col gap-1">
      <label
        htmlFor={id}
        className="text-[10px] font-medium text-muted-foreground uppercase">
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon-sm"
          className={STEP_BUTTON_CLASS}
          onClick={() => handleStep(-step)}
          disabled={disabled || parseNumberText(text, kind) === 0}
          aria-label={decreaseLabel}>
          <IconMinus className="h-3.5 w-3.5" />
        </Button>
        <input
          id={id}
          type="text"
          inputMode={kind === "decimal" ? "decimal" : "numeric"}
          pattern={kind === "integer" ? "[0-9]*" : undefined}
          enterKeyHint="done"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            const nextText = sanitizeNumberText(e.target.value, kind);
            setText(nextText);
            onChange(parseNumberText(nextText, kind));
          }}
          onBlur={() => setText(formatNumberText(parseNumberText(text, kind)))}
          onFocus={(e) => e.target.select()}
          disabled={disabled}
          className="h-10 w-10 rounded-lg bg-background text-center text-sm font-semibold text-foreground ring-1 ring-border outline-none focus:ring-primary disabled:opacity-50 sm:w-16"
          placeholder={placeholder}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          className={STEP_BUTTON_CLASS}
          onClick={() => handleStep(step)}
          disabled={disabled}
          aria-label={increaseLabel}>
          <IconPlus className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
