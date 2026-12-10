"use client";

import { ExerciseListItem } from "@/components/library/exercises/ExerciseListItem";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/Button";
import { Exercise } from "@/types";
import { useState } from "react";
import { IconMoodPuzzled } from "@tabler/icons-react";

interface ExercisesListProps {
  visibleExercises: Exercise[];
  hasMore: boolean;
  handleLoadMore: () => void;
}

export default function ExercisesList({ visibleExercises, hasMore, handleLoadMore }: ExercisesListProps) {
  const t = useTranslations("library.exercises");
  const [openExerciseId, setOpenExerciseId] = useState<string | null>(null);

  const toggleExercise = (id: string) => {
    setOpenExerciseId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-1 max-md:-mx-4">
      {visibleExercises.length > 0 ? (
        visibleExercises.map((exercise) => (
          <ExerciseListItem
            key={exercise.id}
            exercise={exercise}
            isOpen={openExerciseId === exercise.id}
            onToggle={() => toggleExercise(exercise.id)}
          />
        ))
      ) : (
        <div className="mt-2 flex flex-col items-center gap-5 text-center text-sm text-muted-foreground">
          <IconMoodPuzzled
            stroke={1.5}
            className="size-25"
          />
          <p>{t("notFound")}</p>
        </div>
      )}

      {hasMore && (
        <Button
          variant="outline"
          onClick={handleLoadMore}
          className="w-full">
          {t("loadMore")}
        </Button>
      )}
    </div>
  );
}
