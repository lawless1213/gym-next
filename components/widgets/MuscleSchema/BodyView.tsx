"use client";

import { cn } from "@/lib/utils";
import type { MuscleGroup } from "@/types";
import type { BodyViewData } from "./data/types";
import type { MuscleLevel } from "@/lib/domain/trainedMuscles";
import { muscleLevelColor } from "./levelColor";

const CONTOUR = {
  fill: "none",
  stroke: "var(--color-muted-foreground)",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export interface BodyViewProps {
  view: BodyViewData;
  selectedMuscles?: MuscleGroup[];
  onToggleMuscle?: (muscle: MuscleGroup) => void;
  /** Heat map mode: colour each muscle by level instead of selected / not selected. */
  levels?: Partial<Record<MuscleGroup, MuscleLevel>>;
}

/** Renders one body view from data (see ./data). Muscles are clickable and highlighted when selected. */
export function BodyView({ view, selectedMuscles, onToggleMuscle, levels }: BodyViewProps) {
  const contour = { ...CONTOUR, strokeWidth: view.strokeWidth };

  return (
    <svg
      viewBox={view.viewBox}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-auto">
      {view.layers.map((layer, index) => {
        const level = layer.type === "muscle" ? (levels?.[layer.id] ?? 0) : 0;
        return layer.type === "muscle" ? (
          <g
            key={layer.id}
            id={layer.id}
            onClick={() => onToggleMuscle?.(layer.id)}
            style={levels && level ? { color: muscleLevelColor(level) } : undefined}
            className={cn(
              levels
                ? "text-background"
                : [
                    "cursor-pointer active:text-muscle lg:hover:text-muscle",
                    selectedMuscles?.includes(layer.id) ? "text-muscle" : "text-background",
                  ],
            )}>
            {layer.paths.map((d) => (
              <path
                key={d}
                d={d}
                fill="currentColor"
              />
            ))}
            {layer.outline?.map((d) => (
              <path
                key={d}
                d={d}
                {...contour}
              />
            ))}
          </g>
        ) : (
          <g key={`outline-${index}`}>
            {layer.lines.map(([x1, y1, x2, y2], i) => (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                {...contour}
              />
            ))}
            {layer.paths.map((d, i) => (
              <path
                key={i}
                d={d}
                {...contour}
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
