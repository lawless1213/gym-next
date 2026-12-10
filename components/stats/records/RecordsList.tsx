"use client";

import { useModal } from "@/components/modals/ModalProvider";
import ActionCard from "@/components/widgets/cards/ActionCard";
import RecordCard from "@/components/widgets/cards/RecordCard";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import SkeletonSwitcher from "@/components/shared/Skeleton/SkeletonSwitcher";
import { useAuth } from "@/hooks/useAuth";
import { PersonalRecord } from "@/types";
import { IconBolt } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

interface RecordsListProps {
  records: PersonalRecord[];
  loading: boolean;
}

function toMillis(d: unknown): number {
  if (d == null) return 0;
  if (typeof d === "number") return d;
  if (typeof d === "string") return new Date(d).getTime();
  if (d instanceof Date) return d.getTime();
  if (typeof d === "object") {
    const ts = d as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof ts.toMillis === "function") return ts.toMillis();
    if (typeof ts.seconds === "number") {
      return ts.seconds * 1000 + Math.floor((ts.nanoseconds ?? 0) / 1e6);
    }
  }
  return 0;
}

export default function RecordsList({ records, loading }: RecordsListProps) {
  const t = useTranslations("stats.records");
  const tNotification = useTranslations("notification");
  const { open } = useModal();
  const { user } = useAuth();

  const isVerified = user?.emailVerified;

  const handleClick = () => {
    if (!isVerified) {
      toast.warning(tNotification("verifyRequiredWarning"));
      return;
    }

    open("quickWorkout");
  };

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-muted-foreground">{t("title")}</h2>

      <SkeletonSwitcher
        isLoading={loading}
        skeleton={
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <SkeletonBone
                key={i}
                br={12}
                height={68}
              />
            ))}
          </div>
        }>
        {records && records.length ? (
          <div className="space-y-3">
            {records
              .slice()
              .sort((a, b) => toMillis(b.date) - toMillis(a.date))
              .map((record) => (
                <RecordCard
                  key={`${record.exerciseId}-${toMillis(record.date)}`}
                  record={record}
                />
              ))}
          </div>
        ) : (
          <ActionCard
            title={t("empty")}
            icon={IconBolt}
            onClick={() => handleClick()}
          />
        )}
      </SkeletonSwitcher>
    </div>
  );
}
