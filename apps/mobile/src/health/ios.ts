import { NativeModules, Platform } from "react-native";

import { emptySnapshot, type HealthSnapshot } from "./types";

type HealthValue = { value: number; startDate?: string; endDate?: string };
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

function permissions(AppleHealthKit: any) {
  const P = AppleHealthKit.Constants?.Permissions ?? AppleHealthKit.Permissions ?? {};
  return {
    permissions: {
      read: [
        P.HeartRate,
        P.HeartRateVariability,
        P.RestingHeartRate,
        P.SleepAnalysis,
        P.StepCount,
        P.OxygenSaturation,
        P.RespiratoryRate,
      ].filter(Boolean),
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
    AppleHealthKit.initHealthKit(permissions(AppleHealthKit), (err: unknown) => resolve(!err));
  });
}

function latest(method: string, options: object): Promise<HealthValue | null> {
  const AppleHealthKit = kit();
  if (!AppleHealthKit?.[method]) return Promise.resolve(null);
  return new Promise((resolve) => {
    AppleHealthKit[method](options, (err: unknown, result: HealthValue | HealthValue[]) => {
      if (err || result == null) {
        resolve(null);
        return;
      }
      // Sample queries return an array. getStepCount returns one value.
      const sample = Array.isArray(result) ? result[0] : result;
      resolve(sample ?? null);
    });
  });
}

function sleepHoursLastNight(): Promise<number | null> {
  const AppleHealthKit = kit();
  if (!AppleHealthKit?.getSleepSamples) return Promise.resolve(null);
  const start = new Date();
  start.setHours(18, 0, 0, 0);
  start.setDate(start.getDate() - 1);
  return new Promise((resolve) => {
    AppleHealthKit.getSleepSamples(
      { startDate: start.toISOString(), endDate: new Date().toISOString() },
      (err: unknown, samples: SleepSample[]) => {
        if (err || !samples?.length) {
          resolve(null);
          return;
        }
        const asleep = samples.filter((s) => /ASLEEP|CORE|DEEP|REM/i.test(String(s.value)));
        const intervals = asleep
          .map((s) => [new Date(s.startDate).getTime(), new Date(s.endDate).getTime()] as const)
          .sort((a, b) => a[0] - b[0]);
        const merged: [number, number][] = [];
        for (const iv of intervals) {
          const last = merged[merged.length - 1];
          if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]);
          else merged.push([iv[0], iv[1]]);
        }
        const ms = merged.reduce((n, iv) => n + (iv[1] - iv[0]), 0);
        resolve(ms > 0 ? ms / 3_600_000 : null);
      },
    );
  });
}

export async function readSnapshot(): Promise<HealthSnapshot> {
  const snap = emptySnapshot();
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const opts = {
    startDate: start.toISOString(),
    endDate: new Date().toISOString(),
    limit: 1,
    ascending: false,
  };

  const [hr, hrv, steps, spo2, resp, sleep] = await Promise.all([
    latest("getHeartRateSamples", opts),
    latest("getHeartRateVariabilitySamples", opts),
    latest("getStepCount", { date: new Date().toISOString() }),
    latest("getOxygenSaturationSamples", opts),
    latest("getRespiratoryRateSamples", opts),
    sleepHoursLastNight(),
  ]);

  if (hr?.value) snap.heartRate = hr.value;
  if (hrv?.value) snap.hrvMs = hrv.value > 5 ? hrv.value : hrv.value * 1000;
  if (steps?.value) snap.steps = steps.value;
  if (spo2?.value) snap.spo2Percent = spo2.value <= 1 ? spo2.value * 100 : spo2.value;
  if (resp?.value) snap.respiratoryRate = resp.value;
  snap.sleepHours = sleep;
  return snap;
}
