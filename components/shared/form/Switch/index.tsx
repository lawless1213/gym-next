"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** A settings row that toggles on tap: label (and optional hint) on the left, the switch on the right. */
export function Switch({
  checked,
  onChange,
  label,
  description,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  className?: string;
}) {
  const hintId = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-describedby={description ? hintId : undefined}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        {description && (
          <span
            id={hintId}
            className="text-xs text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          "relative h-6.5 w-11 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-border",
        )}>
        <span
          className={cn(
            "absolute top-0.75 size-5 rounded-full transition-all",
            checked ? "left-5.75 bg-primary-foreground" : "left-0.75 bg-muted-foreground",
          )}
        />
      </span>
    </button>
  );
}
