import { useId } from "react";
import { Button } from "../../Button";

export function ChipGroup<T extends string>({
  items,
  value,
  label,
  onChange,
  error,
  id,
  formatLabel,
}: {
  items: readonly T[];
  value: T[];
  onChange: (next: T[]) => void;
  error?: string;
  label?: string;
  id?: string;
  formatLabel?: (item: T) => string;
}) {
  const generatedId = useId();
  const groupId = id ?? generatedId;
  const errorId = `${groupId}-error`;

  // A group of checkboxes: <fieldset> + <legend> names the group for screen readers.
  return (
    <fieldset
      id={groupId}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      className="min-w-0 space-y-1.5">
      {label && <legend className="mb-2 block text-sm font-medium text-foreground">{label}</legend>}
      <div className="flex flex-wrap gap-2">
        {items.map((item) => {
          const checked = value.includes(item);
          return (
            <Button
              variant={checked ? "default" : "secondary"}
              key={item}
              type="button"
              role="checkbox"
              aria-checked={checked}
              onClick={() => onChange(checked ? value.filter((v) => v !== item) : [...value, item])}>
              {formatLabel ? formatLabel(item) : item}
            </Button>
          );
        })}
      </div>
      {error && (
        <p
          id={errorId}
          className="text-sm text-red-500">
          {error}
        </p>
      )}
    </fieldset>
  );
}
