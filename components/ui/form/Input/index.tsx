"use client";

import clsx from "clsx";
import { forwardRef, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Label } from "../Label";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { Button } from "../../Button";

type InputType = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
  classes?: string;
  icon?: React.ReactNode;
  withoutError?: boolean;
};

type InputProps = {
  input: InputType;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(({ input }, ref) => {
  const t = useTranslations("components.input");
  const [isVisible, setIsVisible] = useState(false);
  const { label, error, classes, icon: _icon, className, withoutError, ...rest } = input;
  const generatedId = useId();
  const inputId = rest.id || generatedId;
  const errorId = `${inputId}-error`;
  const describedBy = [rest["aria-describedby"], error && !withoutError ? errorId : undefined]
    .filter(Boolean)
    .join(" ");

  const isPasswordInput = rest.type === "password";

  const inputType = isPasswordInput ? (isVisible ? "text" : "password") : (rest.type ?? "text");

  return (
    <div className="w-full">
      {label && <Label label={{ text: label, for: inputId }} />}

      <div className="relative flex items-center">
        <input
          ref={ref}
          {...rest}
          id={inputId}
          type={inputType}
          aria-invalid={error ? true : rest["aria-invalid"]}
          aria-describedby={describedBy || undefined}
          className={clsx(
            "w-full flex-1 [appearance:textfield] rounded-xl bg-secondary px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
            isPasswordInput && "pr-12",
            error && "ring-2 ring-red-500",
            classes,
            className,
          )}
        />

        {isPasswordInput && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsVisible((prev) => !prev)}
            aria-label={t("showPassword")}
            aria-pressed={isVisible}
            className="absolute right-2 text-muted-foreground hover:text-foreground">
            {isVisible ? (
              <IconEyeOff
                stroke={1.5}
                className="size-5"
              />
            ) : (
              <IconEye
                stroke={1.5}
                className="size-5"
              />
            )}
          </Button>
        )}
      </div>

      {!withoutError && (
        <p
          id={errorId}
          className="min-h-5 pt-0.5 pl-3 text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
});

Input.displayName = "Input";
