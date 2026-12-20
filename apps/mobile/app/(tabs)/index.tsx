import type { ComponentProps } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, PrimaryButton, PulseHero, SectionHeader, StatTile } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { healthStoreName } from "@/health";
import { connectHealth } from "@/health/connect";
import { useHealthSync } from "@/health/useHealthSync";
import { DisclaimerFooter } from "@/legal/DisclaimerFooter";
import { STRESS_SCORE_NOTE } from "@/legal/copy";
import { buildBaseline, computeStress } from "@/score/engine";
import { levelFor } from "@/score/mind";
import { calendarDays, lastNDays, todayVitals, useAppStore } from "@/store/appStore";
import { LineChart } from "@/viz/charts";

type IconName = ComponentProps<typeof Ionicons>["name"];

export default function TodayScreen() {
  const days = useAppStore((s) => s.days);
  const scans = useAppStore((s) => s.scans);
  const snap = useAppStore((s) => s.snapshot);
  const setSettings = useAppStore((s) => s.setSettings);
  const { busy, refresh, connected } = useHealthSync();

  const today = todayVitals(days);
  const history = lastNDays(days, 15).filter((d) => d.date !== today?.date);
  const stress = computeStress({
    hrvMs: today?.hrvMs ?? null,
    heartRate: today?.restingHeartRate ?? today?.heartRate ?? null,
    sleepHours: today?.sleepHours ?? null,
    respiratoryRate: today?.respiratoryRate ?? null,
    spo2Percent: today?.spo2Percent ?? null,
    baseline: buildBaseline(history.map((d) => ({ hrvMs: d.hrvMs, restingHr: d.restingHeartRate ?? d.heartRate }))),
  });
  const week = calendarDays(days, 7);
  const lastMind = scans.find((s) => s.mode === "face" && s.mind);
  const lastHeart = scans.find((s) => s.mode === "finger");

  const kcalGoal = snap?.moveGoalKcal ?? 500;
  const minutesGoal = snap?.exerciseGoalMinutes ?? 30;
  const kcal = snap?.activeEnergyKcal ?? today?.activeEnergyKcal ?? null;
  const exMin = snap?.exerciseMinutes ?? today?.exerciseMinutes ?? null;
  const steps = today?.steps ?? null;

  async function connect() {
    const ok = await connectHealth();
    setSettings({ healthConnected: ok });
    if (ok) void refresh(true);
  }

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const vitals: { icon: IconName; tint: string; label: string; value: string; unit?: string; show: boolean }[] = [
    { icon: "heart", tint: color.accent.pulse, label: "Heart rate", value: fmt(today?.heartRate), unit: "bpm", show: true },
    { icon: "pulse", tint: color.accent.calm, label: "HRV", value: fmt(today?.hrvMs), unit: "ms", show: true },
    { icon: "bed", tint: color.status.info, label: "Sleep", value: today?.sleepHours != null ? today.sleepHours.toFixed(1) : "—", unit: "h", show: true },
    { icon: "heart-circle", tint: "#FF8FA3", label: "Resting HR", value: fmt(snap?.restingHeartRate ?? today?.restingHeartRate), unit: "bpm", show: true },
    { icon: "walk", tint: "#FFB86B", label: "Walking HR", value: fmt(snap?.walkingHeartRate), unit: "bpm", show: snap?.walkingHeartRate != null },
    { icon: "water", tint: color.accent.glow, label: "Blood oxygen", value: fmt(today?.spo2Percent), unit: "%", show: today?.spo2Percent != null },
    { icon: "cloud", tint: "#9AD0FF", label: "Respiratory rate", value: fmt(today?.respiratoryRate), unit: "/min", show: today?.respiratoryRate != null },
    { icon: "speedometer", tint: color.status.ok, label: "VO₂ max", value: snap?.vo2Max != null ? snap.vo2Max.toFixed(1) : "—", unit: "ml/kg/min", show: snap?.vo2Max != null },
    { icon: "fitness", tint: "#FF6B9A", label: "Blood pressure", value: snap?.bpSystolic != null ? `${Math.round(snap.bpSystolic)}/${Math.round(snap.bpDiastolic ?? 0)}` : "—", unit: "mmHg", show: snap?.bpSystolic != null },
    { icon: "thermometer", tint: "#FFA36B", label: "Body temp", value: snap?.bodyTempC != null ? snap.bodyTempC.toFixed(1) : "—", unit: "°C", show: snap?.bodyTempC != null },
    { icon: "flower", tint: color.accent.calm, label: "Mindful", value: fmt(snap?.mindfulMinutes), unit: "min", show: snap?.mindfulMinutes != null },
    { icon: "scale", tint: "#C9B6FF", label: "Weight", value: snap?.weightKg != null ? snap.weightKg.toFixed(1) : "—", unit: "kg", show: snap?.weightKg != null },
    { icon: "volume-high", tint: color.status.watch, label: "Noise exposure", value: fmt(snap?.noiseDb), unit: "dB", show: snap?.noiseDb != null },
  ];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView
        contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void refresh(true)} tintColor={color.accent.pulse} />}
      >
        <View>
          <Text style={{ color: color.text.muted, fontWeight: "600" }}>
            {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </Text>
          <Text style={{ color: color.text.primary, fontSize: 30, fontWeight: "800", letterSpacing: -0.5 }}>{greeting}</Text>
        </View>

        <PulseHero>
          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.text.secondary, fontWeight: "600" }}>Stress estimate</Text>
              <Text style={{ color: color.text.primary, fontSize: 60, fontWeight: "800", letterSpacing: -1 }}>{stress.score ?? "—"}</Text>
              <Text style={{ color: color.accent.glow, fontWeight: "700", fontSize: 18 }}>{stress.label}</Text>
            </View>
            <Pressable onPress={() => router.push("/(tabs)/trends")} style={{ width: 150 }}>
              <LineChart id="hero" height={90} data={week.map((d) => ({ label: d.date.slice(8), value: d.stressScore }))} />
            </Pressable>
          </View>
          {stress.drivers.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 }}>
              {stress.drivers.map((d) => (
                <View key={d.id} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.07)" }}>
                  <Text style={{ color: color.text.secondary, fontSize: 12 }}>{d.detail}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <Text style={{ color: color.text.muted, marginTop: 10, fontSize: 12, lineHeight: 17 }}>{STRESS_SCORE_NOTE}</Text>
        </PulseHero>

        {!connected ? (
          <Card style={{ gap: 10, borderColor: "rgba(92,225,230,0.3)" }}>
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Ionicons name="watch-outline" size={22} color={color.accent.glow} />
              <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16, flex: 1 }}>
                {Platform.OS === "android" ? "Connect your watch" : `Connect ${healthStoreName()}`}
              </Text>
            </View>
            <Body muted>
              {Platform.OS === "android"
                ? "Bring in heart rate, HRV, sleep, steps, workouts, blood oxygen, breathing, VO₂ max and more from Galaxy Watch, Pixel Watch, Fitbit, Garmin, Oura and other apps that sync to Health Connect."
                : "Bring in heart rate, HRV, sleep, activity, workouts, blood oxygen, breathing, VO₂ max and more from your iPhone and Apple Watch."}
            </Body>
            <PrimaryButton label="Connect" tone="glow" onPress={() => void connect()} />
          </Card>
        ) : null}

        <View style={{ flexDirection: "row", gap: 12 }}>
          <QuickAction icon="happy-outline" tint={color.accent.calm} label="Mind check" onPress={() => router.push("/scan/face")} />
          <QuickAction icon="finger-print" tint={color.accent.pulse} label="Heart scan" onPress={() => router.push("/scan/finger")} />
          <QuickAction icon="leaf-outline" tint={color.status.ok} label="Breathe" onPress={() => router.push("/breathe")} />
          <QuickAction icon="timer-outline" tint={color.status.watch} label="Focus" onPress={() => router.push("/focus")} />
        </View>

        <Pressable onPress={() => router.push("/scan/face")}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: "rgba(139,124,255,0.16)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="sparkles" size={22} color={color.accent.calm} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16 }}>Mind</Text>
              <Text style={{ color: color.text.secondary, marginTop: 2 }}>
                {lastMind?.mind
                  ? `Stress ${levelFor(lastMind.mind.stress).toLowerCase()} · Anxiety ${levelFor(lastMind.mind.anxiety).toLowerCase()} · ${timeAgo(lastMind.at)}`
                  : "No mind check yet. Take a 30-second check."}
              </Text>
            </View>
            {lastMind?.mind ? (
              <View style={{ alignItems: "center" }}>
                <Text style={{ color: color.accent.calm, fontWeight: "800", fontSize: 22 }}>{lastMind.mind.calm}</Text>
                <Text style={{ color: color.text.muted, fontSize: 10 }}>calm</Text>
              </View>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={color.text.muted} />
            )}
          </Card>
        </Pressable>

        <SectionHeader title="Activity" />
        <Card style={{ gap: 16 }}>
          <ActivityBar icon="footsteps" tint={color.accent.glow} label="Steps" value={steps} goal={STEP_GOAL} unit="steps" />
          <ActivityBar icon="flash" tint={color.accent.calm} label="Active minutes" value={exMin} goal={minutesGoal} unit="min" />
          <ActivityBar icon="flame" tint={color.status.watch} label="Active calories" value={kcal} goal={kcalGoal} unit="kcal" />
        </Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          <StatTile icon="map" tint={color.status.ok} label="Distance" value={snap?.distanceKm != null ? snap.distanceKm.toFixed(2) : today?.distanceKm != null ? today.distanceKm.toFixed(2) : "—"} unit="km" />
          {snap?.flightsClimbed != null ? (
            <StatTile icon="trending-up" tint="#C9B6FF" label="Flights climbed" value={fmt(snap.flightsClimbed)} />
          ) : null}
        </View>
        {snap?.workouts?.length ? (
          <Card style={{ gap: 10 }}>
            <Text style={{ color: color.text.primary, fontWeight: "700" }}>Workouts today</Text>
            {snap.workouts.map((w, i) => (
              <View key={`${w.start}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Ionicons name="barbell" size={18} color="#B4FF39" />
                <Text style={{ color: color.text.primary, flex: 1 }}>{w.name}</Text>
                <Text style={{ color: color.text.secondary }}>
                  {w.minutes} min{w.kcal != null ? ` · ${w.kcal} kcal` : ""}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        <SectionHeader title="Heart & vitals" action="Trends" onAction={() => router.push("/(tabs)/trends")} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {vitals
            .filter((v) => v.show)
            .map((v) => (
              <StatTile key={v.label} icon={v.icon} tint={v.tint} label={v.label} value={v.value} unit={v.unit} />
            ))}
        </View>
        {snap?.sources?.length ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Ionicons name="watch-outline" size={14} color={color.text.muted} />
            <Text style={{ color: color.text.muted, fontSize: 12 }}>Data from {snap.sources.join(", ")}</Text>
          </View>
        ) : null}

        {lastHeart ? (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Ionicons name="finger-print" size={22} color={color.accent.pulse} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.text.primary, fontWeight: "700" }}>Last heart scan</Text>
              <Text style={{ color: color.text.secondary, marginTop: 2 }}>
                {lastHeart.bpm} bpm{lastHeart.rmssdMs != null ? ` · HRV ${Math.round(lastHeart.rmssdMs)} ms` : ""} · {timeAgo(lastHeart.at)}
              </Text>
            </View>
          </Card>
        ) : null}

        <DisclaimerFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickAction({ icon, tint, label, onPress }: { icon: IconName; tint: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: color.bg.surface }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: `${tint}26`, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={20} color={tint} />
        </View>
        <Text style={{ color: color.text.primary, fontSize: 12, fontWeight: "600" }}>{label}</Text>
      </View>
    </Pressable>
  );
}

const STEP_GOAL = 8000;

function ActivityBar({
  icon,
  tint,
  label,
  value,
  goal,
  unit,
}: {
  icon: IconName;
  tint: string;
  label: string;
  value: number | null;
  goal: number;
  unit: string;
}) {
  const progress = value == null || goal <= 0 ? 0 : Math.min(1, value / goal);
  const met = value != null && value >= goal;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: `${tint}22`, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={16} color={tint} />
        </View>
        <Text style={{ color: color.text.secondary, fontWeight: "600", flex: 1 }}>{label}</Text>
        <Text style={{ color: color.text.primary, fontWeight: "800", fontSize: 16 }}>
          {value == null ? "—" : Math.round(value).toLocaleString()}
          <Text style={{ color: color.text.muted, fontSize: 12, fontWeight: "600" }}>
            {` / ${Math.round(goal).toLocaleString()} ${unit}`}
          </Text>
        </Text>
        {met ? <Ionicons name="checkmark-circle" size={16} color={color.status.ok} /> : null}
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
        {progress > 0 ? <View style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 4, backgroundColor: tint }} /> : null}
      </View>
    </View>
  );
}

function fmt(n: number | null | undefined): string {
  return n == null ? "—" : String(Math.round(n));
}

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
