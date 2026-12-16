"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { useFormatter, useTranslations } from "next-intl";
import { ChartLegend } from "@/components/shared/charts/ChartLegend";
import { ChartTooltip } from "@/components/shared/charts/ChartTooltip";
import { gridProps, quietAxis } from "@/components/shared/charts/chartStyles";
import type { AiDay } from "@/lib/admin/ai";

const OK = "var(--chart-ok)";
const FAILED = "var(--chart-failed)";

type Point = { day: string; label: string; ok: number; failed: number; limited: number };

/** Rounds only the top of the stack: the failed segment, or the ok one when nothing failed that day. */
function segment(top: boolean) {
  function Segment(props: BarShapeProps) {
    const p = props.payload as Point | undefined;
    const isTop = top || (p !== undefined && p.failed === 0);
    // Spread only geometry and paint: the rest of BarShapeProps isn't valid on an SVG path.
    const { x, y, width, height, fill, stroke, strokeWidth } = props;
    return (
      <Rectangle
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        radius={isTop ? [4, 4, 0, 0] : 0}
      />
    );
  }
  return Segment;
}
const OkSegment = segment(false);
const FailedSegment = segment(true);

/**
 * AI requests per day, stacked: successful below, failed (try refunded) on top. The two colours are close for some
 * colour-blind readers, so they are also told apart by order, a 2px gap, the legend, the tooltip and the table view.
 */
export function AiRequestsChart({ days }: { days: AiDay[] }) {
  const t = useTranslations("admin.ai.chart");
  const format = useFormatter();
  const data: Point[] = days.map((d) => ({
    day: d.day,
    label: format.dateTime(new Date(`${d.day}T12:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" }),
    ok: d.ok,
    failed: d.failed,
    limited: d.limited,
  }));

  return (
    <div className="flex flex-col gap-3">
      <ChartLegend
        items={[
          { label: t("ok"), color: OK },
          { label: t("failed"), color: FAILED },
        ]}
      />
      <div className="h-52 w-full min-w-0">
        <ResponsiveContainer
          width="100%"
          height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -12 }}
            barCategoryGap="22%"
            maxBarSize={28}
            accessibilityLayer={false}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="label"
              {...quietAxis}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              {...quietAxis}
              allowDecimals={false}
              width={36}
            />
            <Tooltip
              cursor={{ fill: "var(--secondary)", opacity: 0.5 }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
                if (!p) return null;
                return (
                  <ChartTooltip
                    title={p.label}
                    rows={[
                      { label: t("ok"), value: p.ok, color: OK },
                      { label: t("failed"), value: p.failed, color: FAILED },
                      { label: t("limited"), value: p.limited },
                    ]}
                  />
                );
              }}
            />
            {/* The surface-coloured stroke draws the 2px gap between segments and between bars. */}
            <Bar
              dataKey="ok"
              stackId="requests"
              fill={OK}
              stroke="var(--card)"
              strokeWidth={2}
              shape={OkSegment}
              isAnimationActive={false}
            />
            <Bar
              dataKey="failed"
              stackId="requests"
              fill={FAILED}
              stroke="var(--card)"
              strokeWidth={2}
              shape={FailedSegment}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Table view of the same numbers (screen readers, exact values). */}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{t("table")}</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th
                  scope="col"
                  className="py-1 pr-2 font-semibold">
                  {t("day")}
                </th>
                <th
                  scope="col"
                  className="py-1 pr-2 font-semibold">
                  {t("ok")}
                </th>
                <th
                  scope="col"
                  className="py-1 pr-2 font-semibold">
                  {t("failed")}
                </th>
                <th
                  scope="col"
                  className="py-1 font-semibold">
                  {t("limited")}
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...data].reverse().map((p) => (
                <tr
                  key={p.day}
                  className="border-t border-border/60">
                  <th
                    scope="row"
                    className="py-1 pr-2 font-normal text-muted-foreground">
                    {p.label}
                  </th>
                  <td className="py-1 pr-2">{p.ok}</td>
                  <td className="py-1 pr-2">{p.failed}</td>
                  <td className="py-1">{p.limited}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
