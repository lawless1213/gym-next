// Shared look of Recharts charts: recessive axes and grid in the theme's tokens, so light and dark themes follow.

export const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 } as const;

/** Axis props for a recessive axis: no axis line, no tick marks. */
export const quietAxis = { tick: axisTick, tickLine: false, axisLine: false } as const;

/** Horizontal guide lines only. */
export const gridProps = { vertical: false, stroke: "var(--border)", strokeDasharray: "0" } as const;
