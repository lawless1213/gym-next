import { IconTrendingDown, IconTrendingUp, IconActivity } from "@tabler/icons-react";
import { useLocale } from "next-intl";
import { Measurement } from "@/types";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import SkeletonSwitcher from "@/components/shared/Skeleton/SkeletonSwitcher";
interface MeasurementsListProps {
  progress: Measurement[];
  loading: boolean;
  increaseProfit?: boolean;
  unit?: string;
}

export default function MeasurementsList({ progress, loading, increaseProfit, unit }: MeasurementsListProps) {
  const locale = useLocale();
  const reversedProgress = progress.toReversed();

  return (
    <SkeletonSwitcher
      isLoading={loading}
      skeleton={
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonBone
              key={i}
              br={12}
              height={64}
            />
          ))}
        </div>
      }>
      {progress ? (
        <div className="space-y-3">
          {reversedProgress.map((measurement: Measurement, index: number) => {
            const previousMeasurement = reversedProgress[index + 1];
            const difference = previousMeasurement ? measurement.value - previousMeasurement.value : null;

            let textColorClass = "text-muted-foreground";

            if (difference !== null && difference !== 0) {
              const isGoodProgress = (difference > 0 && increaseProfit) || (difference < 0 && !increaseProfit);
              textColorClass = isGoodProgress ? "text-emerald-500" : "text-rose-500";
            }

            return (
              <div
                key={index}
                className="flex items-center gap-3 border-b border-border/50 p-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                  {difference !== null && difference !== 0 ? (
                    difference > 0 ? (
                      <IconTrendingUp className="h-4 w-4" />
                    ) : (
                      <IconTrendingDown className="h-4 w-4" />
                    )
                  ) : (
                    <IconActivity className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted-foreground">
                    {measurement.date.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}
                  </div>

                  {difference !== null && (
                    <div className={`text-xs font-medium ${textColorClass}`}>
                      {difference > 0 ? `+${difference.toFixed(1)}` : difference.toFixed(1)} {unit}
                    </div>
                  )}
                </div>

                <span className="shrink-0 text-xl font-bold text-foreground tabular-nums">
                  {measurement.value + (unit || "")}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div>empty</div>
      )}
    </SkeletonSwitcher>
  );
}
