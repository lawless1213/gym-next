"use client";

import { useAuth } from "@/hooks/useAuth";
import { useHistory } from "@/hooks/useServices/useHistory";
import WeekStats from "@/components/history/WeekStats";
import WorkoutList from "@/components/history/WorkoutList";
import TrainedMuscles from "@/components/history/TrainedMuscles";

export default function HistoryPage() {
  const { user, loading: isUserLoading } = useAuth();
  const userId = user?.uid;

  const { data: history = [], isLoading: isDataLoading } = useHistory(userId, { period: "week" });
  const loading = isUserLoading || isDataLoading || (!!userId && !history);

  return (
    <div className="flex flex-col gap-4 pb-4">
      <WeekStats
        history={history}
        loading={loading}
      />
      {(loading || history.length > 0) && (
        <TrainedMuscles
          weekHistory={history}
          weekLoading={loading}
        />
      )}
      <WorkoutList
        history={history}
        loading={loading}
      />
    </div>
  );
}
