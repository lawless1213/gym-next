// Sound and vibration at the end of a rest (roadmap 4.3). Browsers only allow audio after a user gesture, so the
// audio context is created (or resumed) when the timer starts — that happens on the "complete set" tap.
import { reportError } from "@/lib/monitoring";

let audio: AudioContext | null = null;

/** Call from the tap that starts the timer. */
export function primeRestSound() {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);
  } catch (error) {
    reportError(error, "rest timer: audio unavailable");
  }
}

/** Three short beeps, the last one higher. Silent if the audio context was never primed. */
export function playRestSound() {
  const ctx = audio;
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    [0, 0.25, 0.5].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = i === 2 ? 1320 : 880;
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(0.3, t0 + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + 0.2);
    });
  } catch (error) {
    reportError(error, "rest timer: sound failed");
  }
}

/** No-op where the Vibration API is missing (iOS Safari, desktops). */
export function vibrateRest() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate([200, 100, 200]);
}
