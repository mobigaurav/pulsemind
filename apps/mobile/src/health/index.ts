import { Platform } from "react-native";

import { emptySnapshot, type HealthSnapshot } from "./types";

export type { HealthSnapshot };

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

export function healthStoreName(): string {
  if (Platform.OS === "android") return "Health Connect";
  if (Platform.OS === "ios") return "Apple Health";
  return "health data";
}
