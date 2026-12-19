/**
 * Face mind check: blends camera physiology with a two-item "right now" self-report.
 * Physiology alone cannot tell anxiety from excitement or exercise, so anxiety leans
 * on the self-report and stress leans on the body signals. Pure function.
 */

export interface MindInput {
  bpm: number;
  rmssdMs: number | null;
  breathsPerMin: number | null;
  /** Personal baselines when known (resting HR / HRV from Health or past scans). */
  baselineHr: number | null;
  baselineHrv: number | null;
  sleepHours: number | null;
  /** Each 0–3: not at all, a little, quite a bit, very much. */
  nervous: number;
  worry: number;
}

export type Level = "Low" | "Mild" | "Moderate" | "High";

export interface MindResult {
  stress: number;
  anxiety: number;
  calm: number;
  energy: number;
  stressLevel: Level;
  anxietyLevel: Level;
  physiology: number;
  selfReport: number;
  drivers: string[];
  suggestion: { title: string; body: string; route: "/breathe" | "/focus" };
}

export const MIND_QUESTIONS = [
  { id: "nervous", text: "Right now, how nervous, anxious or on edge do you feel?" },
  { id: "worry", text: "Right now, how hard is it to stop or control worrying?" },
] as const;

export const ANSWERS = ["Not at all", "A little", "Quite a bit", "Very much"] as const;

/** RMSSD above this from a camera scan is almost always motion or lighting noise. */
const MAX_CAMERA_RMSSD = 150;

export function levelFor(n: number): Level {
  if (n < 25) return "Low";
  if (n < 50) return "Mild";
  if (n < 75) return "Moderate";
  return "High";
}

export function computeMind(input: MindInput): MindResult {
  const baseHr = input.baselineHr ?? 68;
  const baseHrv = input.baselineHrv ?? 40;
  const drivers: string[] = [];

  const parts: { w: number; v: number }[] = [];
  const hrStrain = clamp01(0.3 + (input.bpm - baseHr) / 30);
  parts.push({ w: 0.4, v: hrStrain });
  drivers.push(
    input.bpm > baseHr + 8
      ? `Pulse ${input.bpm} bpm, above your usual ${Math.round(baseHr)}`
      : `Pulse ${input.bpm} bpm, near your usual ${Math.round(baseHr)}`,
  );

  let hrvStrain: number | null = null;
  if (input.rmssdMs != null && input.rmssdMs > MAX_CAMERA_RMSSD) {
    drivers.push("Beat-to-beat variation was too noisy to use this time");
  } else if (input.rmssdMs != null && input.rmssdMs > 0) {
    hrvStrain = clamp01(1.1 - input.rmssdMs / baseHrv);
    parts.push({ w: 0.4, v: hrvStrain });
    drivers.push(
      input.rmssdMs < baseHrv * 0.8
        ? `Beat-to-beat variation is lower than usual (${Math.round(input.rmssdMs)} ms)`
        : `Beat-to-beat variation looks steady (${Math.round(input.rmssdMs)} ms)`,
    );
  }

  if (input.breathsPerMin != null) {
    parts.push({ w: 0.2, v: clamp01((input.breathsPerMin - 12) / 10) });
    drivers.push(
      input.breathsPerMin > 18
        ? `Breathing is quick at ${input.breathsPerMin} breaths/min`
        : `Breathing is relaxed at ${input.breathsPerMin} breaths/min`,
    );
  }

  const wsum = parts.reduce((n, p) => n + p.w, 0);
  const physiology = parts.reduce((n, p) => n + p.w * p.v, 0) / wsum;
  const self = clamp01((clampAnswer(input.nervous) + clampAnswer(input.worry)) / 6);

  const stress = pct(0.75 * physiology + 0.25 * self);
  const anxiety = pct(0.65 * self + 0.35 * physiology);
  const calm = pct(1 - (0.5 * physiology + 0.5 * self));
  const rest = input.sleepHours != null ? clamp01(input.sleepHours / 8) : null;
  const recovery = 1 - (hrvStrain != null ? 0.5 * hrvStrain + 0.5 * hrStrain : 0.8 * hrStrain);
  const energy = pct(0.9 * (rest != null ? 0.5 * rest + 0.5 * recovery : recovery));

  let suggestion: MindResult["suggestion"];
  if (anxiety >= 50) {
    suggestion = {
      title: "Try a 2-minute slow breath",
      body: "Long, slow exhales are one of the fastest ways to settle an anxious body.",
      route: "/breathe",
    };
  } else if (stress >= 50) {
    suggestion = {
      title: "Take a breathing break",
      body: "Your body signals look strained. A few minutes of paced breathing can bring them down.",
      route: "/breathe",
    };
  } else if (stress >= 35 || anxiety >= 35) {
    suggestion = {
      title: "A one-minute reset",
      body: "You're mostly steady with a little tension. A short paced-breathing round can take the edge off.",
      route: "/breathe",
    };
  } else {
    suggestion = {
      title: "Good moment to focus",
      body: "You look settled. Use it for a short, distraction-free focus session.",
      route: "/focus",
    };
  }

  return {
    stress,
    anxiety,
    calm,
    energy,
    stressLevel: levelFor(stress),
    anxietyLevel: levelFor(anxiety),
    physiology: pct(physiology),
    selfReport: clampAnswer(input.nervous) + clampAnswer(input.worry),
    drivers,
    suggestion,
  };
}

function clampAnswer(n: number): number {
  return Math.max(0, Math.min(3, Math.round(n)));
}
function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}
function pct(n: number): number {
  return Math.round(clamp01(n) * 100);
}
