import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Eyebrow, Metric, PrimaryButton, PulseHero } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { readHealthSnapshot } from "@/health";
import { DisclaimerFooter } from "@/legal/DisclaimerFooter";
import { STRESS_SCORE_NOTE } from "@/legal/copy";
import { lastNDays, todayVitals, useAppStore } from "@/store/appStore";
import { buildBaseline, computeStress } from "@/score/engine";

export default function TodayScreen() {
  const days = useAppStore((s) => s.days);
  const scans = useAppStore((s) => s.scans);
  const journal = useAppStore((s) => s.journal);
  const connected = useAppStore((s) => s.settings.healthConnected);
  const upsertToday = useAppStore((s) => s.upsertToday);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!connected) return;
    setBusy(true);
    try {
      const snap = await readHealthSnapshot();
      upsertToday(snap);
    } finally {
      setBusy(false);
    }
  }, [connected, upsertToday]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const today = todayVitals(days);
  const history = lastNDays(days, 14).slice(0, -1);
  const stress = computeStress({
    hrvMs: today?.hrvMs ?? null,
    heartRate: today?.heartRate ?? null,
    sleepHours: today?.sleepHours ?? null,
    respiratoryRate: today?.respiratoryRate ?? null,
    spo2Percent: today?.spo2Percent ?? null,
    baseline: buildBaseline(history.map((d) => ({ hrvMs: d.hrvMs, restingHr: d.heartRate }))),
  });

  const lastScan = scans[0];
  const lastMood = journal[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView
        contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void refresh()} tintColor={color.accent.pulse} />}
      >
        <Eyebrow>Today</Eyebrow>
        <PulseHero>
          <Text style={{ color: color.text.secondary, fontWeight: "600" }}>Stress estimate</Text>
          <Text style={{ color: color.text.primary, fontSize: 64, fontWeight: "700", letterSpacing: -1 }}>
            {stress.score ?? "—"}
          </Text>
          <Text style={{ color: color.accent.glow, fontWeight: "700", fontSize: 18 }}>{stress.label}</Text>
          <Text style={{ color: color.text.muted, marginTop: 10, lineHeight: 18 }}>{STRESS_SCORE_NOTE}</Text>
        </PulseHero>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          <Metric label="Heart rate" value={fmt(today?.heartRate)} unit="bpm" />
          <Metric label="HRV" value={fmt(today?.hrvMs)} unit="ms" />
          <Metric label="Sleep" value={today?.sleepHours != null ? today.sleepHours.toFixed(1) : "—"} unit="h" />
          <Metric label="Steps" value={today?.steps != null ? String(Math.round(today.steps)) : "—"} />
        </View>

        <PrimaryButton label="Scan pulse" onPress={() => router.push("/(tabs)/scan")} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="Breathe" tone="glow" onPress={() => router.push("/breathe")} />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="Focus" tone="muted" onPress={() => router.push("/focus")} />
          </View>
        </View>

        {lastScan ? (
          <Card>
            <Eyebrow>Last scan</Eyebrow>
            <Body>
              {lastScan.bpm} bpm · {lastScan.mode === "finger" ? "Fingertip" : "Face"} · quality {Math.round(lastScan.quality * 100)}%
            </Body>
          </Card>
        ) : null}

        {lastMood ? (
          <Card>
            <Eyebrow>Last check-in</Eyebrow>
            <Text style={{ fontSize: 28 }}>{lastMood.mood}</Text>
            {lastMood.text ? <Body muted>{lastMood.text}</Body> : null}
          </Card>
        ) : null}

        <Pressable onPress={() => router.push("/legal/disclaimer")}>
          <DisclaimerFooter />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function fmt(n: number | null | undefined): string {
  return n == null ? "—" : String(Math.round(n));
}
