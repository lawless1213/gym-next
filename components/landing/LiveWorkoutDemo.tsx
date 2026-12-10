"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { IconCheck, IconClock, IconTrophy } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BodyView } from "@/components/widgets/MuscleSchema/BodyView";
import { MAN_FRONT } from "@/components/widgets/MuscleSchema/data/manFront";
import { MAN_BACK } from "@/components/widgets/MuscleSchema/data/manBack";
import type { MuscleGroup } from "@/types";

type DemoSet = { weight: number; reps: number };
type DemoExercise = { key: "bench" | "squat"; muscles: MuscleGroup[]; sets: DemoSet[] };

// What the app looks like mid-workout: sets get logged, muscles light up, the heaviest set becomes a record.
const EXERCISES: DemoExercise[] = [
  {
    key: "bench",
    muscles: ["chest", "front-shoulders", "triceps"],
    sets: [
      { weight: 60, reps: 10 },
      { weight: 62.5, reps: 8 },
      { weight: 65, reps: 6 },
    ],
  },
  {
    key: "squat",
    muscles: ["quads", "glutes", "hamstrings"],
    sets: [
      { weight: 80, reps: 8 },
      { weight: 90, reps: 6 },
      { weight: 100, reps: 5 },
    ],
  },
];

type DemoState = {
  exercise: number;
  active: number; // set being logged
  weightShown: boolean;
  reps: number;
  done: number; // completed sets
  record: boolean;
};

// Reduced motion: one finished exercise, no animation.
const STATIC_STATE: DemoState = { exercise: 0, active: 2, weightShown: true, reps: 6, done: 3, record: true };
const START_STATE: DemoState = { exercise: 0, active: 0, weightShown: false, reps: 0, done: 0, record: false };

const noopSubscribe = () => () => {};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function useDemoScript(enabled: boolean): DemoState {
  const [state, setState] = useState<DemoState>(START_STATE);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    (async () => {
      for (let exercise = 0; !cancelled; exercise = (exercise + 1) % EXERCISES.length) {
        await sleep(700);
        if (cancelled) return;
        setState({ ...START_STATE, exercise });

        const { sets } = EXERCISES[exercise];
        for (let i = 0; i < sets.length; i++) {
          await sleep(650);
          if (cancelled) return;
          setState((s) => ({ ...s, active: i, weightShown: true, reps: 0 }));
          await sleep(450);
          for (let rep = 1; rep <= sets[i].reps; rep++) {
            if (cancelled) return;
            setState((s) => ({ ...s, reps: rep }));
            await sleep(130);
          }
          await sleep(250);
          if (cancelled) return;
          setState((s) => ({ ...s, done: i + 1 }));
        }

        await sleep(500);
        if (cancelled) return;
        setState((s) => ({ ...s, record: true }));
        await sleep(2600);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return state;
}

/** Elapsed workout time, mm:ss. Runs only while the demo animates. */
function useStopwatch(enabled: boolean) {
  const [seconds, setSeconds] = useState(754);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [enabled]);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** A number that rolls up when it changes. */
function Rolling({ value }: { value: string }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <AnimatePresence
        mode="popLayout"
        initial={false}>
        <motion.span
          key={value}
          initial={{ y: "70%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-70%", opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function LiveWorkoutDemo() {
  const t = useTranslations("landing.demo");
  const tUnits = useTranslations("components.measurement");
  // The server can't know the motion preference: render the animated start state until hydrated, so the markup matches.
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const prefersReduced = useReducedMotion() ?? false;
  const reduceMotion = hydrated && prefersReduced;
  const scripted = useDemoScript(!reduceMotion);
  const state = reduceMotion ? STATIC_STATE : scripted;
  const time = useStopwatch(!reduceMotion);

  const exercise = EXERCISES[state.exercise];
  const progress = state.done / exercise.sets.length;
  const worked = state.done > 0 ? exercise.muscles : [];
  const best = exercise.sets.reduce((a, b) => (b.weight > a.weight ? b : a));

  return (
    <figure
      role="img"
      aria-label={t("label")}
      className="relative mx-auto w-full max-w-sm">
      {/* Phone-like frame: the app's own surfaces and colours, not a screenshot. */}
      <div
        aria-hidden
        className="rounded-[2.25rem] bg-card p-2 shadow-2xl ring-1 shadow-black/40 ring-border">
        <div className="flex flex-col gap-4 rounded-[1.75rem] bg-background p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-display font-bold text-foreground">{t("workout")}</span>
            <span className="flex items-center gap-1 font-semibold text-primary tabular-nums">
              <IconClock className="size-4" />
              {time}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-24 shrink-0 gap-1 [&_g]:transition-colors [&_g]:duration-700 [&_svg]:h-full">
              <BodyView
                view={MAN_FRONT}
                selectedMuscles={worked}
              />
              <BodyView
                view={MAN_BACK}
                selectedMuscles={worked}
              />
            </div>
            <div className="min-w-0 flex-1">
              <AnimatePresence
                mode="wait"
                initial={false}>
                <motion.p
                  key={exercise.key}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  className="truncate font-semibold text-foreground">
                  {t(`exercises.${exercise.key}`)}
                </motion.p>
              </AnimatePresence>
              <p className="text-sm text-muted-foreground tabular-nums">
                {t("setsDone", { done: state.done, total: exercise.sets.length })}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                <motion.div
                  className="h-full origin-left rounded-full bg-primary"
                  animate={{ scaleX: progress }}
                  initial={false}
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                />
              </div>
            </div>
          </div>

          <ol className="flex flex-col gap-2">
            {exercise.sets.map((set, index) => {
              const isDone = index < state.done;
              const isActive = index === state.active && !isDone;
              const showWeight = isDone || (isActive && state.weightShown);
              const reps = isDone ? set.reps : isActive ? state.reps : 0;
              return (
                <li
                  key={`${exercise.key}-${index}`}
                  className={cn(
                    "flex items-center gap-3 rounded-xl p-2.5 pl-3 text-sm transition-colors duration-300",
                    isDone ? "bg-primary/10 ring-1 ring-primary/30" : "bg-secondary",
                    isActive && "ring-1 ring-foreground/20",
                  )}>
                  <span className="w-4 font-bold text-muted-foreground">{index + 1}</span>
                  <span className="flex flex-1 items-baseline gap-1 font-semibold text-foreground tabular-nums">
                    {showWeight ? (
                      <Rolling value={String(set.weight)} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                    <span className="text-xs font-normal text-muted-foreground">{tUnits("kg")}</span>
                  </span>
                  <span className="flex flex-1 items-baseline gap-1 font-semibold text-foreground tabular-nums">
                    {reps > 0 ? <Rolling value={String(reps)} /> : <span className="text-muted-foreground">—</span>}
                    <span className="text-xs font-normal text-muted-foreground">{t("reps")}</span>
                  </span>
                  <motion.span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full",
                      isDone ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                    )}
                    animate={isDone ? { scale: [0.6, 1.15, 1] } : { scale: 1 }}
                    transition={{ duration: 0.35 }}>
                    <IconCheck className="size-4" />
                  </motion.span>
                </li>
              );
            })}
          </ol>

          <div className="h-9">
            <AnimatePresence>
              {state.record && (
                <motion.div
                  key={`record-${exercise.key}`}
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 18 }}
                  className="flex items-center justify-center gap-2 rounded-full bg-volt px-4 py-2 text-sm font-semibold text-volt-foreground">
                  <IconTrophy className="size-4" />
                  {t("record", { weight: best.weight, unit: tUnits("kg") })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </figure>
  );
}
