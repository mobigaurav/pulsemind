import { useEffect } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import Svg, { Polyline } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";

import { PpgCameraView } from "../../modules/ppg-camera";
import { Body, PrimaryButton } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { SCAN_NOTE } from "@/legal/copy";
import { useAppStore } from "@/store/appStore";
import type { ScanMode } from "@/signal/ppg";
import { KeepAwake } from "./KeepAwake";
import { usePulseScan } from "./usePulseScan";

export function ScanSession({ mode }: { mode: ScanMode }) {
  const scan = usePulseScan(mode);
  const addScan = useAppStore((s) => s.addScan);

  useEffect(() => {
    void scan.ensurePermission();
    return () => scan.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (scan.result?.ok && scan.result.bpm) {
      addScan({
        mode,
        bpm: scan.result.bpm,
        rmssdMs: scan.result.rmssdMs,
        quality: scan.result.quality,
      });
    }
  }, [addScan, mode, scan.result]);

  const wave = scan.samples.map((s) => (mode === "finger" ? s.r : s.g));
  const points = wave
    .map((v, i) => {
      const x = (i / Math.max(1, wave.length - 1)) * 300;
      const min = Math.min(...wave);
      const max = Math.max(...wave);
      const y = 70 - ((v - min) / Math.max(1, max - min)) * 60;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <KeepAwake />
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.px20, gap: space.px16 }}>
        <Text style={{ color: color.text.primary, fontSize: 24, fontWeight: "700" }}>
          {mode === "finger" ? "Fingertip scan" : "Face pulse scan"}
        </Text>
        <View
          style={{
            height: 280,
            borderRadius: radius.xl,
            overflow: "hidden",
            backgroundColor: "#000",
            borderWidth: mode === "face" ? 3 : 0,
            borderColor: color.accent.glow,
          }}
        >
          <PpgCameraView
            style={{ flex: 1 }}
            active={scan.running}
            facing={mode === "face" ? "front" : "back"}
            torch={mode === "finger" && scan.running}
            roi={mode === "face" ? "face" : "full"}
            onSample={(e) => scan.onSample(e.nativeEvent)}
            onError={(e) => scan.setHint(e.nativeEvent.message)}
          />
        </View>

        <View style={{ height: 80, backgroundColor: color.bg.surface, borderRadius: radius.md, overflow: "hidden" }}>
          <Svg width="100%" height="80" viewBox="0 0 300 80">
            <Polyline points={points} fill="none" stroke={color.accent.pulse} strokeWidth="2" />
          </Svg>
        </View>

        {Platform.OS === "web" ? (
          <Body muted>Web preview uses a demo pulse. A real scan needs the iOS or Android app.</Body>
        ) : null}
        <Body muted>{scan.hint}</Body>
        <View style={{ height: 8, backgroundColor: color.bg.muted, borderRadius: 99 }}>
          <View style={{ width: `${Math.round(scan.progress * 100)}%`, height: 8, backgroundColor: color.accent.pulse, borderRadius: 99 }} />
        </View>

        {scan.result ? (
          <View style={{ gap: 8 }}>
            {scan.result.ok ? (
              <>
                <Text style={{ color: color.text.primary, fontSize: 40, fontWeight: "700" }}>{scan.result.bpm} bpm</Text>
                <Body muted>
                  Quality {Math.round(scan.result.quality * 100)}%
                  {scan.result.rmssdMs != null ? ` · rough HRV ${scan.result.rmssdMs} ms` : ""}
                </Body>
              </>
            ) : (
              <Body>{scan.result.reason}</Body>
            )}
            <Body muted>{SCAN_NOTE}</Body>
          </View>
        ) : null}

        <View style={{ marginTop: "auto", gap: 10, paddingBottom: 8 }}>
          {scan.running ? (
            <PrimaryButton label="Stop" tone="muted" onPress={scan.stop} />
          ) : (
            <PrimaryButton label={scan.result ? "Scan again" : "Start scan"} onPress={() => void scan.start()} />
          )}
          <PrimaryButton label="Done" tone="glow" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
