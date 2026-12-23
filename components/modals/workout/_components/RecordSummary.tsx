"use client";

import { IconTrophy } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { percentOf, recordE1rm } from "@/lib/domain/oneRepMax";
import type { PersonalRecord } from "@/types";

/** Share of 1RM suggested as a working weight in the workout. */
const WORKING_PERCENT = 75;

/** The exercise's record in the workout: the record set, the 1RM estimate and a working weight from it. */
export function RecordSummary({ record }: { record: PersonalRecord }) {
  const t = useTranslations("workout.modal.exercise");
  const tMeasurement = useTranslations("components.measurement");
  const { params } = useUserPreferences();
  const unit = tMeasurement(params.weight);
  const e1rm = recordE1rm(record);

  const cells = [
    { label: t("record"), value: `${record.weight} × ${record.reps}` },
    { label: t("e1rm"), value: e1rm === null ? "—" : `${e1rm} ${unit}` },
    {
      label: t("percentOfMax", { percent: WORKING_PERCENT }),
      value: e1rm === null ? "—" : `${percentOf(e1rm, WORKING_PERCENT)} ${unit}`,
    },
  ];

  return (
    <div className="flex items-center gap-3 rounded-xl bg-secondary p-3">
      <IconTrophy
        aria-hidden
        className="size-5 shrink-0 text-primary"
      />
      <dl className="grid flex-1 grid-cols-3 gap-2">
        {cells.map((cell) => (
          <div
            key={cell.label}
            className="flex min-w-0 flex-col gap-0.5">
            <dt className="truncate text-[10px] font-medium text-muted-foreground uppercase">{cell.label}</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">{cell.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
