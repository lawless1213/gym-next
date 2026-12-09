"use client";

type LabelType = {
  text: string;
  icon?: React.ReactNode;
  for: string;
  id?: string;
};

type LabelProps = {
  label: LabelType;
};

export const Label = ({ label }: LabelProps) => {
  return (
    <label
      id={label.id}
      htmlFor={label.for}
      className="mb-2 block items-center gap-1.5 text-sm font-medium text-foreground">
      {label.icon && <span>{label.icon}</span>}
      <span>{label.text}</span>
    </label>
  );
};

Label.displayName = "Label";
