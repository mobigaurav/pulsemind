import { Linking, Platform } from "react-native";

import {
  emptySnapshot,
  type HealthAvailability,
  type HealthDay,
  type HealthSnapshot,
  type WorkoutSummary,
} from "./types";

export type { HealthAvailability, HealthDay, HealthSnapshot, WorkoutSummary };

const HEALTH_CONNECT_PACKAGE = "com.google.android.apps.healthdata";

export async function healthAvailability(): Promise<HealthAvailability> {
  if (Platform.OS === "android") {
    const android = await import("./android");
    return android.availability();
  }
  return (await isHealthAvailable()) ? "available" : "unavailable";
}

/** Sends the user to install or update Health Connect from Google Play. */
export async function installHealthConnect(): Promise<void> {
  const market = `market://details?id=${HEALTH_CONNECT_PACKAGE}&url=healthconnect%3A%2F%2Fonboarding`;
  const web = `https://play.google.com/store/apps/details?id=${HEALTH_CONNECT_PACKAGE}`;
  try {
    await Linking.openURL(market);
  } catch {
    await Linking.openURL(web);
  }
}

/** Opens the system screen where the user can grant or revoke health permissions. */
export async function openHealthSettings(): Promise<void> {
  if (Platform.OS === "android") {
    const android = await import("./android");
    await android.openSettings();
    return;
  }
  const url = "x-apple-health://";
  if (await Linking.canOpenURL(url).catch(() => false)) {
    await Linking.openURL(url);
    return;
  }
  await Linking.openSettings();
}

export async function isHealthAvailable(): Promise<boolean> {
  if (Platform.OS === "ios") {
    const ios = await import("./ios");
    return ios.isAvailable();
  }
  if (Platform.OS === "android") {
    const android = await import("./android");
    return android.isAvailable();
  }
  return false;
}

export async function requestHealthPermissions(): Promise<boolean> {
  if (Platform.OS === "ios") {
    const ios = await import("./ios");
    return ios.requestPermissions();
  }
  if (Platform.OS === "android") {
    const android = await import("./android");
    return android.requestPermissions();
  }
  return false;
}

export async function readHealthSnapshot(): Promise<HealthSnapshot> {
  if (Platform.OS === "ios") {
    const ios = await import("./ios");
    return ios.readSnapshot();
  }
  if (Platform.OS === "android") {
    const android = await import("./android");
    return android.readSnapshot();
  }
  return emptySnapshot();
}

export async function readHealthHistory(days = 30): Promise<HealthDay[]> {
  try {
    if (Platform.OS === "ios") {
      const ios = await import("./ios");
      return await ios.readHistory(days);
    }
    if (Platform.OS === "android") {
      const android = await import("./android");
      return await android.readHistory(days);
    }
  } catch {
    /* history is best-effort */
  }
  return [];
}

export function healthStoreName(): string {
  if (Platform.OS === "android") return "Health Connect";
  if (Platform.OS === "ios") return "Apple Health";
  return "health data";
}
