import { NativeModules, Platform } from "react-native";

import {
  dayKey,
  emptyDay,
  emptySnapshot,
  mergeIntervalsHours,
  sleepNightKey,
  type HealthDay,
  type HealthSnapshot,
  type WorkoutSummary,
} from "./types";

type HealthValue = { value: number; startDate: string; endDate?: string; sourceName?: string };
type SleepSample = { value: string; startDate: string; endDate: string };

function kit(): any | null {
  if (Platform.OS !== "ios") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const packaged = require("react-native-health");
    const candidate = NativeModules.AppleHealthKit ?? packaged?.default ?? packaged;
    return typeof candidate?.initHealthKit === "function" ? candidate : null;
  } catch {
    return null;
  }
}

/** Everything an iPhone or Apple Watch writes that Mind Pulse+ shows. */
const READ_PERMISSIONS = [
  "HeartRate",
  "RestingHeartRate",
  "WalkingHeartRateAverage",
  "HeartRateVariability",
  "SleepAnalysis",
  "StepCount",
  "DistanceWalkingRunning",
  "FlightsClimbed",
  "ActiveEnergyBurned",
  "AppleExerciseTime",
  "AppleStandTime",
  "ActivitySummary",
  "Vo2Max",
  "OxygenSaturation",
  "RespiratoryRate",
  "MindfulSession",
  "Weight",
  "BodyTemperature",
  "BloodPressureSystolic",
  "BloodPressureDiastolic",
  "EnvironmentalAudioExposure",
  "Workout",
] as const;

function permissions(AppleHealthKit: any) {
  let packagedPerms: Record<string, string> | undefined;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const packaged = require("react-native-health");
    packagedPerms = (packaged?.default ?? packaged)?.Constants?.Permissions;
  } catch {
    packagedPerms = undefined;
  }
  const P = AppleHealthKit.Constants?.Permissions ?? AppleHealthKit.Permissions ?? packagedPerms ?? {};
  return {
    permissions: {
      read: READ_PERMISSIONS.map((key) => P[key] ?? key),
      write: [],
    },
  };
}

export async function isAvailable(): Promise<boolean> {
  const AppleHealthKit = kit();
  if (!AppleHealthKit) return false;
  return new Promise((resolve) => {
    AppleHealthKit.isAvailable((err: unknown, ok: boolean) => resolve(!err && !!ok));
  });
}

export async function requestPermissions(): Promise<boolean> {
  const AppleHealthKit = kit();
  if (!AppleHealthKit) return false;
  return new Promise((resolve) => {
    try {
      AppleHealthKit.initHealthKit(permissions(AppleHealthKit), (err: unknown) => resolve(!err));
    } catch {
      resolve(false);
    }
  });
}

/** Calls a HealthKit reader and never rejects; a denied or empty type yields null. */
function call<T>(method: string, options: object): Promise<T | null> {
  const AppleHealthKit = kit();
  if (typeof AppleHealthKit?.[method] !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      AppleHealthKit[method](options, (err: unknown, result: T) => resolve(err || result == null ? null : result));
    } catch {
      resolve(null);
    }
  });
}

async function samples(method: string, options: object): Promise<HealthValue[]> {
  const result = await call<HealthValue[] | HealthValue>(method, options);
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

const hrvMs = (v: number) => (v > 5 ? v : v * 1000);

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function sumByDay(values: HealthValue[], scale = 1): Map<string, number> {
  const out = new Map<string, number>();
  for (const v of values) {
    if (!Number.isFinite(v.value)) continue;
    const key = dayKey(new Date(v.startDate));
    out.set(key, (out.get(key) ?? 0) + v.value * scale);
  }
  return out;
}

function avgByDay(values: HealthValue[], map: (n: number) => number = (n) => n): Map<string, number> {
  const acc = new Map<string, { n: number; sum: number }>();
  for (const v of values) {
    if (!Number.isFinite(v.value)) continue;
    const key = dayKey(new Date(v.startDate));
    const cur = acc.get(key) ?? { n: 0, sum: 0 };
    cur.n += 1;
    cur.sum += map(v.value);
    acc.set(key, cur);
  }
  return new Map([...acc].map(([k, { n, sum }]) => [k, sum / n]));
}

function sleepByNight(rows: SleepSample[]): Map<string, number> {
  const byNight = new Map<string, [number, number][]>();
  for (const s of rows) {
    if (!/ASLEEP|CORE|DEEP|REM/i.test(String(s.value))) continue;
    const start = new Date(s.startDate);
    const key = sleepNightKey(start);
    const list = byNight.get(key) ?? [];
    list.push([start.getTime(), new Date(s.endDate).getTime()]);
    byNight.set(key, list);
  }
  return new Map([...byNight].map(([k, ivs]) => [k, mergeIntervalsHours(ivs)]));
}

function latestValue(rows: HealthValue[]): number | null {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => b.startDate.localeCompare(a.startDate));
  return Number.isFinite(sorted[0].value) ? sorted[0].value : null;
}

export async function readSnapshot(): Promise<HealthSnapshot> {
  const snap = emptySnapshot();
  const today = startOfToday();
  const now = new Date().toISOString();
  const todayOpts = { startDate: today.toISOString(), endDate: now };
  const week = new Date(today);
  week.setDate(week.getDate() - 7);
  const recentOpts = { startDate: week.toISOString(), endDate: now, ascending: false, limit: 20 };
  const sleepStart = new Date(today);
  sleepStart.setHours(-6);

  const [
    hr,
    rhr,
    walkHr,
    hrv,
    steps,
    distance,
    flights,
    energy,
    exercise,
    stand,
    summary,
    vo2,
    spo2,
    resp,
    mindful,
    weight,
    temp,
    bp,
    noise,
    sleep,
    workouts,
  ] = await Promise.all([
    samples("getHeartRateSamples", { ...todayOpts, ascending: false, limit: 1 }),
    samples("getRestingHeartRateSamples", recentOpts),
    samples("getWalkingHeartRateAverage", recentOpts),
    samples("getHeartRateVariabilitySamples", recentOpts),
    call<HealthValue>("getStepCount", { date: now }),
    samples("getDailyDistanceWalkingRunningSamples", { ...todayOpts, unit: "meter" }),
    samples("getDailyFlightsClimbedSamples", todayOpts),
    samples("getActiveEnergyBurned", todayOpts),
    samples("getAppleExerciseTime", todayOpts),
    samples("getAppleStandTime", todayOpts),
    call<any[]>("getActivitySummary", todayOpts),
    samples("getVo2MaxSamples", { startDate: new Date(Date.now() - 180 * 864e5).toISOString(), endDate: now, limit: 1 }),
    samples("getOxygenSaturationSamples", recentOpts),
    samples("getRespiratoryRateSamples", recentOpts),
    call<{ startDate: string; endDate: string }[]>("getMindfulSession", todayOpts),
    call<HealthValue>("getLatestWeight", { unit: "gram" }),
    samples("getBodyTemperatureSamples", { ...recentOpts, unit: "celsius" }),
    call<any[]>("getBloodPressureSamples", { ...recentOpts, limit: 1 }),
    samples("getEnvironmentalAudioExposure", { ...todayOpts, ascending: false, limit: 30 }),
    call<SleepSample[]>("getSleepSamples", { startDate: sleepStart.toISOString(), endDate: now }),
    call<{ data?: any[] }>("getAnchoredWorkouts", { ...todayOpts, type: "Workout" }),
  ]);

  snap.heartRate = latestValue(hr);
  snap.restingHeartRate = latestValue(rhr);
  snap.walkingHeartRate = latestValue(walkHr);
  const hrvLatest = latestValue(hrv);
  snap.hrvMs = hrvLatest != null ? hrvMs(hrvLatest) : null;
  if (steps?.value) snap.steps = steps.value;
  const meters = distance.reduce((n, d) => n + (d.value || 0), 0);
  if (meters) snap.distanceKm = meters / 1000;
  const floors = flights.reduce((n, d) => n + (d.value || 0), 0);
  if (floors) snap.flightsClimbed = floors;

  const s = Array.isArray(summary) ? summary[summary.length - 1] : null;
  const kcal = energy.reduce((n, d) => n + (d.value || 0), 0);
  snap.activeEnergyKcal = s?.activeEnergyBurned ?? (kcal || null);
  snap.moveGoalKcal = s?.activeEnergyBurnedGoal || null;
  const exMin = exercise.reduce((n, d) => n + (d.value || 0), 0);
  snap.exerciseMinutes = s?.appleExerciseTime ?? (exMin || null);
  snap.exerciseGoalMinutes = s?.appleExerciseTimeGoal || null;
  const standMin = stand.reduce((n, d) => n + (d.value || 0), 0);
  snap.standHours = s?.appleStandHours ?? (standMin ? Math.round(standMin / 60) : null);
  snap.standGoalHours = s?.appleStandHoursGoal || null;

  snap.vo2Max = latestValue(vo2);
  const spo2Latest = latestValue(spo2);
  if (spo2Latest != null) snap.spo2Percent = spo2Latest <= 1 ? spo2Latest * 100 : spo2Latest;
  snap.respiratoryRate = latestValue(resp);

  if (mindful?.length) {
    const ms = mindful.reduce((n, m) => n + (new Date(m.endDate).getTime() - new Date(m.startDate).getTime()), 0);
    snap.mindfulMinutes = Math.round(ms / 60000);
  }
  if (weight?.value) snap.weightKg = weight.value / 1000;
  snap.bodyTempC = latestValue(temp);
  const bpLatest = bp?.[0];
  if (bpLatest) {
    snap.bpSystolic = bpLatest.bloodPressureSystolicValue ?? null;
    snap.bpDiastolic = bpLatest.bloodPressureDiastolicValue ?? null;
  }
  if (noise.length) snap.noiseDb = noise.reduce((n, v) => n + v.value, 0) / noise.length;

  if (sleep?.length) {
    const hours = sleepByNight(sleep).get(dayKey(today));
    if (hours) snap.sleepHours = hours;
  }

  const sourceNames = new Set<string>();
  for (const row of [...hr, ...rhr, ...hrv, ...spo2, ...resp, ...noise, ...((sleep ?? []) as any[]), ...((workouts?.data ?? []) as any[])]) {
    const name = (row as any)?.sourceName;
    if (typeof name === "string" && name && name !== "Health") sourceNames.add(name);
  }
  snap.sources = [...sourceNames];

  snap.workouts = (workouts?.data ?? []).map(
    (w: any): WorkoutSummary => ({
      name: String(w.activityName ?? "Workout"),
      minutes: Math.round((Number(w.duration) || 0) / 60),
      kcal: Number.isFinite(Number(w.calories)) ? Math.round(Number(w.calories)) : null,
      start: String(w.start ?? w.startDate ?? ""),
    }),
  );

  return snap;
}

export async function readHistory(days: number): Promise<HealthDay[]> {
  const end = new Date();
  const start = startOfToday();
  start.setDate(start.getDate() - (days - 1));
  const opts = { startDate: start.toISOString(), endDate: end.toISOString() };
  const sleepStart = new Date(start);
  sleepStart.setHours(-6);

  const [steps, energy, exercise, distance, hr, rhr, hrv, sleep] = await Promise.all([
    samples("getDailyStepCountSamples", opts),
    samples("getActiveEnergyBurned", opts),
    samples("getAppleExerciseTime", opts),
    samples("getDailyDistanceWalkingRunningSamples", { ...opts, unit: "meter" }),
    samples("getHeartRateSamples", { ...opts, ascending: true }),
    samples("getRestingHeartRateSamples", { ...opts, ascending: true }),
    samples("getHeartRateVariabilitySamples", { ...opts, ascending: true }),
    call<SleepSample[]>("getSleepSamples", { startDate: sleepStart.toISOString(), endDate: end.toISOString() }),
  ]);

  const stepsBy = sumByDay(steps);
  const energyBy = sumByDay(energy);
  const exerciseBy = sumByDay(exercise);
  const distanceBy = sumByDay(distance, 1 / 1000);
  const hrBy = avgByDay(hr);
  const rhrBy = avgByDay(rhr);
  const hrvBy = avgByDay(hrv, hrvMs);
  const sleepBy = sleepByNight(sleep ?? []);

  const out: HealthDay[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const key = dayKey(d);
    const day = emptyDay(key);
    day.steps = round(stepsBy.get(key));
    day.activeEnergyKcal = round(energyBy.get(key));
    day.exerciseMinutes = round(exerciseBy.get(key));
    day.distanceKm = stepsBy.has(key) || distanceBy.has(key) ? round(distanceBy.get(key), 2) : null;
    day.heartRate = round(hrBy.get(key));
    day.restingHeartRate = round(rhrBy.get(key));
    day.hrvMs = round(hrvBy.get(key));
    day.sleepHours = round(sleepBy.get(key), 1);
    out.push(day);
  }
  return out;
}

function round(n: number | undefined, digits = 0): number | null {
  if (n == null || !Number.isFinite(n)) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
