"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconDownload } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/shared/Button";
import { useAuth } from "@/hooks/useAuth";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { getUserHistory } from "@/lib/services/history";
import { historyCsv } from "@/lib/domain/oneRepMax";
import { reportError } from "@/lib/monitoring";
import { getLocalizedText, type Locale, type LocalizedText } from "@/types/common";

const PERIODS = ["all", "365-days", "90-days"] as const;
type ExportPeriod = (typeof PERIODS)[number];
/** "All time" still needs a limit for the query; far above any real history. */
const ALL_TIME_LIMIT = 20_000;

function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Settings → My data: the user's workout history as a CSV file (one row per set), for any period. Free for all. */
export default function ExportHistory() {
  const t = useTranslations("settings.preferences.data");
  const tMeasurement = useTranslations("components.measurement");
  const locale = useLocale() as Locale;
  const { user } = useAuth();
  const { params } = useUserPreferences();
  const [period, setPeriod] = useState<ExportPeriod>("all");
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const workouts = await getUserHistory(user.uid, period === "all" ? { amount: ALL_TIME_LIMIT } : { period });
      if (workouts.length === 0) {
        toast.info(t("empty"));
        return;
      }
      const csv = historyCsv(
        workouts,
        (name) => getLocalizedText(name as LocalizedText, locale),
        tMeasurement(params.weight),
      );
      download(csv, `nextforma-history-${new Date().toISOString().slice(0, 10)}.csv`);
      toast.success(t("done", { count: workouts.length }));
    } catch (error) {
      reportError(error, "history export failed");
      toast.error(t("failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 text-sm font-medium text-foreground">{t("period")}</legend>
        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={period === p ? "default" : "secondary"}
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}>
              {t(`periods.${p}`)}
            </Button>
          ))}
        </div>
      </fieldset>
      <Button
        type="button"
        size="lg"
        disabled={busy || !user}
        onClick={handleExport}>
        <IconDownload className="size-5" />
        {busy ? t("preparing") : t("download")}
      </Button>
    </div>
  );
}
