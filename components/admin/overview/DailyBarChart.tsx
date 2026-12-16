"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFormatter, useTranslations } from "next-intl";
import { ChartTooltip } from "@/components/shared/charts/ChartTooltip";
import { gridProps, quietAxis } from "@/components/shared/charts/chartStyles";

const COLOR = "var(--chart-ok)";

type Point = { day: string; label: string; value: number };

/**
 * One measure per day as bars, with its own scale and the period total in the header. One series, so no legend;
 * the tooltip gives the exact number and a visually hidden table carries the same data for screen readers.
 */
export function DailyBarChart({ title, days }: { title: string; days: { day: string; value: number }[] }) {
  const t = useTranslations("admin.overview.charts");
  const format = useFormatter();
  const data: Point[] = days.map((d) => ({
    day: d.day,
    label: format.dateTime(new Date(`${d.day}T12:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" }),
    value: d.value,
  }));
  const total = data.reduce((sum, p) => sum + p.value, 0);

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{title}</span>
        <span className="font-bold text-foreground tabular-nums">{format.number(total)}</span>
      </figcaption>
      <div
        aria-hidden
        className="h-36 w-full min-w-0">
        <ResponsiveContainer
          width="100%"
          height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -12 }}
            barCategoryGap="22%"
            maxBarSize={22}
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
              width={32}
            />
            <Tooltip
              cursor={{ fill: "var(--secondary)", opacity: 0.5 }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
                if (!p) return null;
                return (
                  <ChartTooltip
                    title={p.label}
                    rows={[{ label: title, value: p.value, color: COLOR }]}
                  />
                );
              }}
            />
            <Bar
              dataKey="value"
              fill={COLOR}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{t("day")}</th>
            <th scope="col">{t("value")}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((p) => (
            <tr key={p.day}>
              <th scope="row">{p.label}</th>
              <td>{p.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
