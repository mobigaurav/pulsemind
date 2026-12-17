import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { color } from "@/design/tokens";
import { useAppStore } from "@/store/appStore";
import { startWatchBridge } from "../modules/watch-bridge";

export default function RootLayout() {
  const hydrated = useAppStore((s) => s.hydrated);

  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => {
      useAppStore.getState().setHydrated();
    });
    if (useAppStore.persist.hasHydrated()) useAppStore.getState().setHydrated();
    return unsub;
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    return startWatchBridge((reading) => {
      useAppStore.getState().upsertToday({
        heartRate: reading.heartRate,
        hrvMs: reading.hrv,
        ...(reading.oxygen != null ? { spo2Percent: reading.oxygen } : {}),
        ...(reading.respiratoryRate != null ? { respiratoryRate: reading.respiratoryRate } : {}),
      });
    });
  }, [hydrated]);

  if (!hydrated) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.bg.canvas },
        }}
      />
    </SafeAreaProvider>
  );
}
