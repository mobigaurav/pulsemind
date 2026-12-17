import { Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";

export type WatchReading = {
  heartRate: number;
  hrv: number;
  oxygen?: number;
  respiratoryRate?: number;
  at: number;
};

type WatchBridgeNative = {
  start: () => void;
  getLastReading: () => Promise<WatchReading | null>;
  addListener: (event: "onReading", listener: (reading: WatchReading) => void) => { remove: () => void };
};

function native(): WatchBridgeNative | null {
  if (Platform.OS !== "ios") return null;
  try {
    return requireNativeModule<WatchBridgeNative>("WatchBridge");
  } catch {
    return null;
  }
}

/** Subscribe to Watch readings. No-op on Android and web. Returns an unsubscribe function. */
export function startWatchBridge(onReading: (reading: WatchReading) => void): () => void {
  const bridge = native();
  if (!bridge) return () => undefined;

  bridge.start();
  const sub = bridge.addListener("onReading", onReading);
  void bridge.getLastReading().then((reading) => {
    if (reading?.heartRate && reading?.hrv) onReading(reading);
  });

  return () => sub.remove();
}
