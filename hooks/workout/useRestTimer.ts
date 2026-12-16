"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import { playRestSound, primeRestSound, vibrateRest } from "@/lib/dom/restAlert";
import {
  adjustRun,
  nextOpenSet,
  restSecondsFor,
  startRun,
  type RestRun,
  type RestSettings,
  type SetRef,
} from "@/lib/domain/restTimer";

/** After this long past the end, a finished rest nobody dismissed goes away on its own. */
const AUTO_DISMISS_MS = 5 * 60 * 1000;

export type RestPhase = "idle" | "running" | "done";

type Exercises = { id: string; sets: { completed: boolean }[] }[];

/**
 * Rest timer of a workout session: started when a set is checked off (if enabled), counted from its end time,
 * with a sound and vibration once when it ends. Lives only in the open workout modal (not saved with the draft).
 */
export function useRestTimer() {
  const { params, updateParam } = useUserPreferences();
  const settings = params.restTimer;
  const [run, setRun] = useState<RestRun | null>(null);
  const [now, setNow] = useState(0);
  const alertedFor = useRef<number | null>(null);
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    if (!run) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= run.endsAt && alertedFor.current !== run.endsAt) {
        alertedFor.current = run.endsAt;
        if (settingsRef.current.sound) playRestSound();
        if (settingsRef.current.vibrate) vibrateRest();
      }
      if (t - run.endsAt > AUTO_DISMISS_MS) setRun(null);
    }, 250);
    return () => window.clearInterval(id);
  }, [run]);

  const startFor = useCallback((exerciseId: string, next: SetRef | null) => {
    primeRestSound();
    const t = Date.now();
    setNow(t);
    setRun(startRun(restSecondsFor(settingsRef.current, exerciseId), exerciseId, next, t));
  }, []);

  /** Call when a set is checked off: starts the rest unless auto-start is off or nothing is left to do. */
  const onSetComplete = useCallback(
    (exercises: Exercises, done: SetRef) => {
      if (!settingsRef.current.autoStart) return;
      const next = nextOpenSet(exercises, done);
      if (next) startFor(done.exerciseId, next);
    },
    [startFor],
  );

  const adjust = useCallback((deltaSeconds: number) => {
    setRun((current) => (current ? adjustRun(current, deltaSeconds, Date.now()) : null));
  }, []);

  const dismiss = useCallback(() => setRun(null), []);

  const saveSettings = useCallback((next: RestSettings) => updateParam("restTimer", next), [updateParam]);

  const phase: RestPhase = !run ? "idle" : now < run.endsAt ? "running" : "done";

  return { run, now, phase, settings, startFor, onSetComplete, adjust, dismiss, saveSettings };
}

export type RestTimer = ReturnType<typeof useRestTimer>;
