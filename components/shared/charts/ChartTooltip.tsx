import type { ReactNode } from "react";

export type ChartTooltipRow = { label: string; value: ReactNode; color?: string };

/** Tooltip box for Recharts `content`: a title and label/value rows, each with its series swatch. */
export function ChartTooltip({ title, rows }: { title: ReactNode; rows: ChartTooltipRow[] }) {
  return (
    <div className="min-w-36 rounded-xl border border-border bg-card p-2.5 text-xs shadow-sm">
      <div className="mb-1.5 font-semibold text-foreground">{title}</div>
      <ul className="flex flex-col gap-1">
        {rows.map((row) => (
          <li
            key={row.label}
            className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              {row.color && (
                <span
                  aria-hidden
                  className="size-2.5 rounded-sm"
                  style={{ background: row.color }}
                />
              )}
              {row.label}
            </span>
            <span className="font-semibold text-foreground tabular-nums">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
