"use client";

import ActionCard from "@/components/widgets/cards/ActionCard";
import { WorkoutCard } from "@/components/widgets/cards/WorkoutCard";
import SkeletonBone from "@/components/shared/Skeleton/SkeletonBone";
import SkeletonSwitcher from "@/components/shared/Skeleton/SkeletonSwitcher";
import { useAuth } from "@/hooks/useAuth";
import { useSchedule } from "@/hooks/useServices/useSchedule";
import { getNextPendingRoutine } from "@/lib/services/schedule";
import { Routine } from "@/types";
import { IconUser } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

export function WorkoutCardSection() {
  const t = useTranslations("home");
  const { user, loading: isUserLoading } = useAuth();
  const userId = user?.uid;

  const { data: scheduleMap, isLoading: isLoading } = useSchedule(userId);
  const isLoadingPendingRoutine = isUserLoading || isLoading || (!!userId && !scheduleMap);

  const nextRoutine: Routine | null = userId && scheduleMap ? getNextPendingRoutine(scheduleMap) : null;

  return (
    <SkeletonSwitcher
      isLoading={isLoadingPendingRoutine}
      skeleton={
        <SkeletonBone
          br={16}
          height={72}
        />
      }>
      {user ? (
        nextRoutine ? (
          <WorkoutCard routine={nextRoutine} />
        ) : (
          <ActionCard title={t("workoutCard.empty")} />
        )
      ) : (
        <ActionCard
          title={t("workoutCard.notAuth")}
          icon={IconUser}
          onClick={() => open("auth")}
        />
      )}
    </SkeletonSwitcher>
  );
}
