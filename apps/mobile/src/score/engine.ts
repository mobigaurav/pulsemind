/**
 * Baseline-relative stress estimate, 0–100 (higher = more strained).
 * Pure function. Missing pillars are omitted, never faked as 50.
 */

export interface Baseline {
  hrvMs: number | null;
  restingHr: number | null;
  sampleDays: number;
}

export interface StressInput {
  hrvMs: number | null;
  heartRate: number | null;
  sleepHours: number | null;
  respiratoryRate: number | null;
  spo2Percent: number | null;
  baseline: Baseline;
}

export interface StressResult {
  score: number | null;
  label: "Calibrating" | "Recovered" | "Balanced" | "Elevated" | "High";
  drivers: { id: string; label: string; detail: string }[];
  calibrating: boolean;
}

export function median(values: number[]): number | null {
  const xs = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (!xs.length) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

export function buildBaseline(history: { hrvMs: number | null; restingHr: number | null }[]): Baseline {
  const hrv = median(history.map((h) => h.hrvMs).filter((v): v is number => v != null));
  const hr = median(history.map((h) => h.restingHr).filter((v): v is number => v != null));
  return { hrvMs: hrv, restingHr: hr, sampleDays: history.length };
}

export function computeStress(input: StressInput): StressResult {
  const drivers: StressResult["drivers"] = [];
  let weighted = 0;
  let weights = 0;

  const calibrating = input.baseline.sampleDays < 3;
  const baseHrv = input.baseline.hrvMs ?? 45;
  const baseHr = input.baseline.restingHr ?? 62;

  if (input.hrvMs != null && input.hrvMs > 0) {
    // Lower HRV than your baseline → higher strain.
    const ratio = input.hrvMs / baseHrv;
    const strain = clamp01(1.15 - ratio);
    weighted += 0.45 * strain;
    weights += 0.45;
    drivers.push({
      id: "hrv",
      label: "HRV",
      detail: calibrating
        ? `${Math.round(input.hrvMs)} ms (baseline still forming)`
        : `${Math.round(input.hrvMs)} ms vs your ${Math.round(baseHrv)} ms baseline`,
    });
  }

  if (input.heartRate != null && input.heartRate > 0) {
    const delta = (input.heartRate - baseHr) / 25;
    const strain = clamp01(0.35 + delta);
    weighted += 0.35 * strain;
    weights += 0.35;
    drivers.push({
      id: "hr",
      label: "Heart rate",
      detail: `${Math.round(input.heartRate)} bpm vs your ${Math.round(baseHr)} bpm baseline`,
    });
  }

  if (input.sleepHours != null && input.sleepHours > 0) {
    const strain = clamp01(1 - input.sleepHours / 8);
    weighted += 0.2 * strain;
    weights += 0.2;
    drivers.push({
      id: "sleep",
      label: "Sleep",
      detail: `${input.sleepHours.toFixed(1)} h last night`,
    });
  }

  if (weights === 0) {
    return { score: null, label: "Calibrating", drivers, calibrating: true };
  }

  let score = (weighted / weights) * 100;

  if (input.respiratoryRate != null && input.respiratoryRate > 0) {
    score += clamp01((input.respiratoryRate - 12) / 8) * 8;
  }
  if (input.spo2Percent != null) {
    const spo2 = input.spo2Percent <= 1 ? input.spo2Percent * 100 : input.spo2Percent;
    if (spo2 > 0 && spo2 < 95) score += Math.min((95 - spo2) * 1.5, 7.5);
  }

  score = Math.round(Math.min(100, Math.max(0, score)));
  return {
    score,
    label: labelFor(score, calibrating),
    drivers,
    calibrating,
  };
}

function labelFor(score: number, calibrating: boolean): StressResult["label"] {
  if (calibrating) return "Calibrating";
  if (score < 25) return "Recovered";
  if (score < 50) return "Balanced";
  if (score < 75) return "Elevated";
  return "High";
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}
