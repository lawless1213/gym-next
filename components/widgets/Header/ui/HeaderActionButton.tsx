"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/shared/Tooltip";
import { Button } from "@/components/shared/Button";

type HeaderActionButtonProps = {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
};

/** Round outline icon button with a tooltip. Needs a TooltipProvider above it. */
export function HeaderActionButton({ label, onClick, children }: HeaderActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon-lg"
          variant="outline"
          aria-label={label}
          onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
