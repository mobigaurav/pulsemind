import {
  dayKey,
  emptyDay,
  emptySnapshot,
  mergeIntervalsHours,
  sleepNightKey,
  type HealthAvailability,
  type HealthDay,
  type HealthSnapshot,
} from "./types";

async function hc() {
  return import("react-native-health-connect");
}

/** Must match the android.permission.health.READ_* entries in app.json. */
const RECORD_TYPES = [
  "HeartRate",
  "HeartRateVariabilityRmssd",
  "RestingHeartRate",
  "SleepSession",
  "Steps",
  "Distance",
  "FloorsClimbed",
  "ActiveCaloriesBurned",
  "ExerciseSession",
  "Vo2Max",
  "OxygenSaturation",
  "RespiratoryRate",
  "Weight",
  "BodyTemperature",
  "BloodPressure",
] as const;
type RecordType = (typeof RECORD_TYPES)[number];

/** Wear OS, Galaxy Watch, Fitbit/Pixel Watch, Garmin, Oura… all reach us through these apps. */
const ORIGINS: Record<string, string> = {
  "com.sec.android.app.shealth": "Samsung Health · Galaxy Watch",
  "com.google.android.apps.fitness": "Google Fit · Wear OS",
  "com.fitbit.FitbitMobile": "Fitbit · Pixel Watch",
  "com.google.android.apps.wear.companion": "Wear OS",
  "com.garmin.android.apps.connectmobile": "Garmin Connect",
  "com.ouraring.oura": "Oura",
  "com.whoop.android": "WHOOP",
  "com.huami.watch.hmwatchmanager": "Zepp · Amazfit",
  "com.xiaomi.wearable": "Mi Fitness",
  "com.mi.health": "Mi Fitness",
  "com.huawei.health": "Huawei Health",
  "com.withings.wiscale2": "Withings",
  "com.polar.polarflow": "Polar Flow",
  "com.coros.coros": "COROS",
  "com.strava": "Strava",
  "com.google.android.apps.healthdata": "Health Connect",
  "com.playingview.mobigaurav.MindPulse": "Mind Pulse+",
};

export function originName(pkg: string): string {
  return ORIGINS[pkg] ?? pkg;
}

const EXERCISE_NAMES: Record<number, string> = {
  2: "Badminton",
  5: "Basketball",
  8: "Cycling",
  9: "Indoor cycling",
  13: "Calisthenics",
  14: "Cricket",
  16: "Dancing",
  25: "Elliptical",
  26: "Exercise class",
  32: "Golf",
  36: "HIIT",
  37: "Hiking",
  48: "Pilates",
  53: "Rowing",
  54: "Rowing machine",
  56: "Running",
  57: "Treadmill run",
  64: "Football",
  68: "Stair climbing",
  70: "Strength training",
  71: "Stretching",
  73: "Open-water swim",
  74: "Pool swim",
  75: "Table tennis",
  76: "Tennis",
  79: "Walking",
  83: "Yoga",
};

export async function availability(): Promise<HealthAvailability> {
  try {
    const HealthConnect = await hc();
    const status = await HealthConnect.getSdkStatus();
    const S = HealthConnect.SdkAvailabilityStatus;
    if (status === S.SDK_AVAILABLE) return "available";
    if (status === S.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return "needs_update";
    return "needs_install";
  } catch {
    return "unavailable";
  }
}

export async function isAvailable(): Promise<boolean> {
  return (await availability()) === "available";
}

export async function requestPermissions(): Promise<boolean> {
  try {
    const HealthConnect = await hc();
    await HealthConnect.initialize();
    const granted = await HealthConnect.requestPermission(
      RECORD_TYPES.map((recordType) => ({ accessType: "read" as const, recordType })),
    );
    if (Array.isArray(granted) && granted.length > 0) return true;
    // Android stops showing the sheet after repeated denials; report any existing grants.
    const existing = await HealthConnect.getGrantedPermissions().catch(() => []);
    return Array.isArray(existing) && existing.length > 0;
  } catch {
    return false;
  }
}

export async function openSettings(): Promise<void> {
  try {
    const HealthConnect = await hc();
    HealthConnect.openHealthConnectSettings();
  } catch {
    /* caller falls back to app settings */
  }
}

function between(start: Date, end = new Date()) {
  return { operator: "between" as const, startTime: start.toISOString(), endTime: end.toISOString() };
}

async function records(recordType: RecordType, start: Date, end = new Date()): Promise<any[]> {
  try {
    const HealthConnect = await hc();
    const out: any[] = [];
    let pageToken: string | undefined;
    do {
      const result: any = await HealthConnect.readRecords(recordType as any, {
        timeRangeFilter: between(start, end),
        pageSize: 1000,
        pageToken,
      } as any);
      out.push(...(result?.records ?? []));
      pageToken = result?.pageToken || undefined;
    } while (pageToken && out.length < 20000);
    return out;
  } catch {
    return [];
  }
}

/** Health Connect aggregates de-duplicate overlapping phone + watch data by the user's app priority. */
async function aggregate(recordType: string, start: Date, end = new Date()): Promise<any | null> {
  try {
    const HealthConnect = await hc();
    return await HealthConnect.aggregateRecord({ recordType, timeRangeFilter: between(start, end) } as any);
  } catch {
    return null;
  }
}

async function aggregateDaily(recordType: string, start: Date, end = new Date()): Promise<any[]> {
  try {
    const HealthConnect = await hc();
    const rows = await HealthConnect.aggregateGroupByPeriod({
      recordType,
      timeRangeFilter: between(start, end),
      timeRangeSlicer: { period: "DAYS", length: 1 },
    } as any);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

const timeOf = (r: any) => new Date(r.time ?? r.startTime ?? r.endTime ?? 0).getTime();

function latest(rows: any[]): any | null {
  if (!rows.length) return null;
  return rows.reduce((a, b) => (timeOf(b) > timeOf(a) ? b : a));
}

function sleepByNight(rows: any[]): Map<string, number> {
  const byNight = new Map<string, [number, number][]>();
  for (const r of rows) {
    const start = new Date(r.startTime);
    const key = sleepNightKey(start);
    const list = byNight.get(key) ?? [];
    list.push([start.getTime(), new Date(r.endTime).getTime()]);
    byNight.set(key, list);
  }
  return new Map([...byNight].map(([k, ivs]) => [k, mergeIntervalsHours(ivs)]));
}

function avgByDay(rows: any[], value: (r: any) => number | null): Map<string, number> {
  const acc = new Map<string, { n: number; sum: number }>();
  for (const r of rows) {
    const v = value(r);
    if (v == null || !Number.isFinite(v)) continue;
    const key = dayKey(new Date(timeOf(r)));
    const cur = acc.get(key) ?? { n: 0, sum: 0 };
    cur.n += 1;
    cur.sum += v;
    acc.set(key, cur);
  }
  return new Map([...acc].map(([k, { n, sum }]) => [k, sum / n]));
}

function dailyMap(rows: any[], value: (result: any) => number | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of rows) {
    const v = value(row?.result ?? {});
    if (v == null || !Number.isFinite(v) || v <= 0) continue;
    out.set(dayKey(new Date(row.startTime)), v);
  }
  return out;
}

const hrAvg = (r: any): number | null => {
  const s = r.samples ?? [];
  if (!s.length) return null;
  return s.reduce((n: number, x: any) => n + (x.beatsPerMinute ?? 0), 0) / s.length;
};

const minutesOf = (r: any) => (new Date(r.endTime).getTime() - new Date(r.startTime).getTime()) / 60000;

export async function readSnapshot(): Promise<HealthSnapshot> {
  const snap = emptySnapshot();
  const HealthConnect = await hc();
  await HealthConnect.initialize();

  const today = startOfToday();
  const week = new Date(today);
  week.setDate(week.getDate() - 7);
  const sleepStart = new Date(today);
  sleepStart.setHours(-6);
  const longAgo = new Date(today);
  longAgo.setDate(longAgo.getDate() - 180);

  const [
    hr,
    hrv,
    rhr,
    stepsAgg,
    distanceAgg,
    floorsAgg,
    energyAgg,
    exercise,
    vo2,
    spo2,
    resp,
    weight,
    temp,
    bp,
    sleep,
  ] = await Promise.all([
    records("HeartRate", today),
    records("HeartRateVariabilityRmssd", week),
    records("RestingHeartRate", week),
    aggregate("Steps", today),
    aggregate("Distance", today),
    aggregate("FloorsClimbed", today),
    aggregate("ActiveCaloriesBurned", today),
    records("ExerciseSession", today),
    records("Vo2Max", longAgo),
    records("OxygenSaturation", week),
    records("RespiratoryRate", week),
    records("Weight", longAgo),
    records("BodyTemperature", week),
    records("BloodPressure", longAgo),
    records("SleepSession", sleepStart),
  ]);

  const lastHr = latest(hr);
  const sample = lastHr?.samples?.[lastHr.samples.length - 1];
  if (sample?.beatsPerMinute) snap.heartRate = sample.beatsPerMinute;
  snap.hrvMs = latest(hrv)?.heartRateVariabilityMillis ?? null;
  snap.restingHeartRate = latest(rhr)?.beatsPerMinute ?? null;
  if (!snap.heartRate) snap.heartRate = snap.restingHeartRate;

  if (stepsAgg?.COUNT_TOTAL) snap.steps = stepsAgg.COUNT_TOTAL;
  const meters = distanceAgg?.DISTANCE?.inMeters;
  if (meters) snap.distanceKm = meters / 1000;
  if (floorsAgg?.FLOORS_CLIMBED_TOTAL) snap.flightsClimbed = Math.round(floorsAgg.FLOORS_CLIMBED_TOTAL);
  const kcal = energyAgg?.ACTIVE_CALORIES_TOTAL?.inKilocalories;
  if (kcal) snap.activeEnergyKcal = kcal;

  const exMin = exercise.reduce((n, r) => n + minutesOf(r), 0);
  if (exMin) snap.exerciseMinutes = Math.round(exMin);
  snap.workouts = exercise.map((r) => ({
    name: r.title || EXERCISE_NAMES[r.exerciseType] || "Workout",
    minutes: Math.round(minutesOf(r)),
    kcal: null,
    start: r.startTime,
  }));

  snap.vo2Max = latest(vo2)?.vo2MillilitersPerMinuteKilogram ?? null;
  const pct = latest(spo2)?.percentage;
  if (pct != null) snap.spo2Percent = pct <= 1 ? pct * 100 : pct;
  snap.respiratoryRate = latest(resp)?.rate ?? null;
  snap.weightKg = latest(weight)?.weight?.inKilograms ?? null;
  snap.bodyTempC = latest(temp)?.temperature?.inCelsius ?? null;
  const lastBp = latest(bp);
  if (lastBp) {
    snap.bpSystolic = lastBp.systolic?.inMillimetersOfMercury ?? null;
    snap.bpDiastolic = lastBp.diastolic?.inMillimetersOfMercury ?? null;
  }
  const hours = sleepByNight(sleep).get(dayKey(today));
  if (hours) snap.sleepHours = hours;

  const origins = new Set<string>();
  for (const r of [...hr, ...hrv, ...rhr, ...exercise, ...sleep, ...spo2, ...resp]) {
    const pkg = r?.metadata?.dataOrigin;
    if (pkg) origins.add(pkg);
  }
  for (const a of [stepsAgg, distanceAgg, energyAgg, floorsAgg]) {
    for (const pkg of a?.dataOrigins ?? []) origins.add(pkg);
  }
  snap.sources = [...new Set([...origins].map(originName))];

  return snap;
}

export async function readHistory(days: number): Promise<HealthDay[]> {
  const HealthConnect = await hc();
  await HealthConnect.initialize();
  const start = startOfToday();
  start.setDate(start.getDate() - (days - 1));
  const sleepStart = new Date(start);
  sleepStart.setHours(-6);

  const [steps, energy, distance, exercise, hr, rhr, hrv, sleep] = await Promise.all([
    aggregateDaily("Steps", start),
    aggregateDaily("ActiveCaloriesBurned", start),
    aggregateDaily("Distance", start),
    records("ExerciseSession", start),
    records("HeartRate", start),
    records("RestingHeartRate", start),
    records("HeartRateVariabilityRmssd", start),
    records("SleepSession", sleepStart),
  ]);

  const stepsBy = dailyMap(steps, (r) => r.COUNT_TOTAL ?? null);
  const energyBy = dailyMap(energy, (r) => r.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? null);
  const distanceBy = dailyMap(distance, (r) => (r.DISTANCE?.inMeters != null ? r.DISTANCE.inMeters / 1000 : null));
  const exerciseBy = new Map<string, number>();
  for (const r of exercise) {
    const key = dayKey(new Date(r.startTime));
    exerciseBy.set(key, (exerciseBy.get(key) ?? 0) + minutesOf(r));
  }
  const hrBy = avgByDay(hr, hrAvg);
  const rhrBy = avgByDay(rhr, (r) => r.beatsPerMinute ?? null);
  const hrvBy = avgByDay(hrv, (r) => r.heartRateVariabilityMillis ?? null);
  const sleepBy = sleepByNight(sleep);

  const out: HealthDay[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const key = dayKey(d);
    const day = emptyDay(key);
    day.steps = round(stepsBy.get(key));
    day.activeEnergyKcal = round(energyBy.get(key));
    day.exerciseMinutes = round(exerciseBy.get(key));
    day.distanceKm = round(distanceBy.get(key), 2);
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
