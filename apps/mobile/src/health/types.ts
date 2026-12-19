export interface HealthSnapshot {
  heartRate: number | null;
  restingHeartRate: number | null;
  walkingHeartRate: number | null;
  hrvMs: number | null;
  sleepHours: number | null;
  steps: number | null;
  distanceKm: number | null;
  flightsClimbed: number | null;
  activeEnergyKcal: number | null;
  exerciseMinutes: number | null;
  standHours: number | null;
  moveGoalKcal: number | null;
  exerciseGoalMinutes: number | null;
  standGoalHours: number | null;
  vo2Max: number | null;
  spo2Percent: number | null;
  respiratoryRate: number | null;
  mindfulMinutes: number | null;
  weightKg: number | null;
  bodyTempC: number | null;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  noiseDb: number | null;
  workouts: WorkoutSummary[];
  /** Apps / devices that contributed data, e.g. "Apple Watch", "Samsung Health". */
  sources: string[];
}

export type HealthAvailability = "available" | "needs_install" | "needs_update" | "unavailable";

export interface WorkoutSummary {
  name: string;
  minutes: number;
  kcal: number | null;
  start: string;
}

/** One calendar day of history used to backfill trends. */
export interface HealthDay {
  date: string;
  heartRate: number | null;
  restingHeartRate: number | null;
  hrvMs: number | null;
  sleepHours: number | null;
  steps: number | null;
  activeEnergyKcal: number | null;
  exerciseMinutes: number | null;
  distanceKm: number | null;
}

export const emptySnapshot = (): HealthSnapshot => ({
  heartRate: null,
  restingHeartRate: null,
  walkingHeartRate: null,
  hrvMs: null,
  sleepHours: null,
  steps: null,
  distanceKm: null,
  flightsClimbed: null,
  activeEnergyKcal: null,
  exerciseMinutes: null,
  standHours: null,
  moveGoalKcal: null,
  exerciseGoalMinutes: null,
  standGoalHours: null,
  vo2Max: null,
  spo2Percent: null,
  respiratoryRate: null,
  mindfulMinutes: null,
  weightKg: null,
  bodyTempC: null,
  bpSystolic: null,
  bpDiastolic: null,
  noiseDb: null,
  workouts: [],
  sources: [],
});

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function emptyDay(date: string): HealthDay {
  return {
    date,
    heartRate: null,
    restingHeartRate: null,
    hrvMs: null,
    sleepHours: null,
    steps: null,
    activeEnergyKcal: null,
    exerciseMinutes: null,
    distanceKm: null,
  };
}

/** Sleep night for a date is the window 18:00 the previous day → 12:00 that day. */
export function sleepNightKey(start: Date): string {
  const d = new Date(start);
  if (d.getHours() >= 18) d.setDate(d.getDate() + 1);
  return dayKey(d);
}

export function mergeIntervalsHours(intervals: [number, number][]): number {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const iv of sorted) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]);
    else merged.push([iv[0], iv[1]]);
  }
  return merged.reduce((n, iv) => n + (iv[1] - iv[0]), 0) / 3_600_000;
}
