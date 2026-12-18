import { emptySnapshot, type HealthSnapshot } from "./types";

async function hc() {
  return import("react-native-health-connect");
}

export async function isAvailable(): Promise<boolean> {
  try {
    const HealthConnect = await hc();
    const status = await HealthConnect.getSdkStatus();
    return status === HealthConnect.SdkAvailabilityStatus.SDK_AVAILABLE;
  } catch {
    return false;
  }
}

export async function requestPermissions(): Promise<boolean> {
  try {
    const HealthConnect = await hc();
    await HealthConnect.initialize();
    const granted = await HealthConnect.requestPermission([
      { accessType: "read", recordType: "HeartRate" },
      { accessType: "read", recordType: "HeartRateVariabilityRmssd" },
      { accessType: "read", recordType: "RestingHeartRate" },
      { accessType: "read", recordType: "SleepSession" },
      { accessType: "read", recordType: "Steps" },
      { accessType: "read", recordType: "OxygenSaturation" },
      { accessType: "read", recordType: "RespiratoryRate" },
    ]);
    return Array.isArray(granted) && granted.length > 0;
  } catch {
    return false;
  }
}

function range() {
  const end = new Date();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return {
    operator: "between" as const,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  };
}

async function lastRecord(recordType: string): Promise<any | null> {
  try {
    const HealthConnect = await hc();
    const result = await HealthConnect.readRecords(recordType as any, {
      timeRangeFilter: range(),
      ascendingOrder: false,
      pageSize: 5,
    });
    return result?.records?.[0] ?? null;
  } catch {
    return null;
  }
}

export async function readSnapshot(): Promise<HealthSnapshot> {
  const snap = emptySnapshot();
  const HealthConnect = await hc();
  await HealthConnect.initialize();

  const hr = await lastRecord("HeartRate");
  const sample = hr?.samples?.[hr.samples.length - 1];
  if (sample?.beatsPerMinute) snap.heartRate = sample.beatsPerMinute;

  const hrv = await lastRecord("HeartRateVariabilityRmssd");
  if (hrv?.heartRateVariabilityMillis) snap.hrvMs = hrv.heartRateVariabilityMillis;

  const rhr = await lastRecord("RestingHeartRate");
  if (!snap.heartRate && rhr?.beatsPerMinute) snap.heartRate = rhr.beatsPerMinute;

  try {
    const steps = await HealthConnect.readRecords("Steps", { timeRangeFilter: range() });
    const total = (steps.records ?? []).reduce((n: number, r: any) => n + (r.count ?? 0), 0);
    if (total) snap.steps = total;
  } catch {
    /* optional */
  }

  const spo2 = await lastRecord("OxygenSaturation");
  if (spo2?.percentage != null) {
    snap.spo2Percent = spo2.percentage <= 1 ? spo2.percentage * 100 : spo2.percentage;
  }

  const resp = await lastRecord("RespiratoryRate");
  if (resp?.rate) snap.respiratoryRate = resp.rate;

  try {
    const start = new Date();
    start.setHours(18, 0, 0, 0);
    start.setDate(start.getDate() - 1);
    const sleep = await HealthConnect.readRecords("SleepSession", {
      timeRangeFilter: {
        operator: "between",
        startTime: start.toISOString(),
        endTime: new Date().toISOString(),
      },
    });
    const ms = (sleep.records ?? []).reduce((n: number, r: any) => {
      return n + (new Date(r.endTime).getTime() - new Date(r.startTime).getTime());
    }, 0);
    if (ms > 0) snap.sleepHours = ms / 3_600_000;
  } catch {
    /* optional */
  }

  return snap;
}
