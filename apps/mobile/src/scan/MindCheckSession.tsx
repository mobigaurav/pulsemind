import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

import { PpgCameraView } from "../../modules/ppg-camera";
import { Body, Card, PrimaryButton } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { CrisisNote } from "@/legal/CrisisNote";
import { MIND_CHECK_NOTE } from "@/legal/copy";
import { ANSWERS, MIND_QUESTIONS, computeMind, type Level, type MindResult } from "@/score/mind";
import { buildBaseline } from "@/score/engine";
import { lastNDays, todayVitals, useAppStore } from "@/store/appStore";
import { Gauge } from "@/viz/charts";
import { KeepAwake } from "./KeepAwake";
import { usePulseScan } from "./usePulseScan";

type Stage = "scan" | "questions" | "result";

const LEVEL_COLOR: Record<Level, string> = {
  Low: color.status.ok,
  Mild: color.status.info,
  Moderate: color.status.watch,
  High: color.status.alert,
};

export function MindCheckSession() {
  const scan = usePulseScan("face");
  const addScan = useAppStore((s) => s.addScan);
  const days = useAppStore((s) => s.days);
  const [stage, setStage] = useState<Stage>("scan");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [mind, setMind] = useState<MindResult | null>(null);

  useEffect(() => {
    void scan.ensurePermission();
    return () => scan.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (scan.result?.ok) setStage("questions");
  }, [scan.result]);

  const baseline = useMemo(() => {
    const history = lastNDays(days, 15).slice(0, -1);
    return buildBaseline(history.map((d) => ({ hrvMs: d.hrvMs, restingHr: d.restingHeartRate ?? d.heartRate })));
  }, [days]);

  function finish() {
    const r = scan.result;
    if (!r?.ok || !r.bpm) return;
    const result = computeMind({
      bpm: r.bpm,
      rmssdMs: r.rmssdMs,
      breathsPerMin: r.breathsPerMin ?? null,
      baselineHr: baseline.restingHr,
      baselineHrv: baseline.hrvMs,
      sleepHours: todayVitals(days)?.sleepHours ?? null,
      nervous: answers.nervous ?? 0,
      worry: answers.worry ?? 0,
    });
    setMind(result);
    addScan({
      mode: "face",
      bpm: r.bpm,
      rmssdMs: r.rmssdMs,
      quality: r.quality,
      mind: {
        stress: result.stress,
        anxiety: result.anxiety,
        calm: result.calm,
        energy: result.energy,
        breathsPerMin: r.breathsPerMin ?? null,
        selfReport: result.selfReport,
      },
    });
    setStage("result");
  }

  function restart() {
    setAnswers({});
    setMind(null);
    setStage("scan");
    void scan.start();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <KeepAwake />
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space.px20, gap: space.px16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: color.text.primary, fontSize: 24, fontWeight: "700" }}>Mind check</Text>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={26} color={color.text.secondary} />
          </Pressable>
        </View>
        <StepDots stage={stage} />

        {stage === "scan" ? <ScanStage scan={scan} /> : null}
        {stage === "questions" ? (
          <QuestionsStage answers={answers} setAnswers={setAnswers} onDone={finish} />
        ) : null}
        {stage === "result" && mind && scan.result ? (
          <ResultStage mind={mind} bpm={scan.result.bpm ?? 0} breaths={scan.result.breathsPerMin ?? null} onAgain={restart} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function StepDots({ stage }: { stage: Stage }) {
  const steps: { id: Stage; label: string }[] = [
    { id: "scan", label: "Read signals" },
    { id: "questions", label: "Check in" },
    { id: "result", label: "Results" },
  ];
  const idx = steps.findIndex((s) => s.id === stage);
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {steps.map((s, i) => (
        <View key={s.id} style={{ flex: 1, gap: 6 }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= idx ? color.accent.calm : color.bg.muted }} />
          <Text style={{ color: i <= idx ? color.text.primary : color.text.muted, fontSize: 11, fontWeight: "600" }}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

function ScanStage({ scan }: { scan: ReturnType<typeof usePulseScan> }) {
  const seconds = Math.max(0, Math.ceil(30 * (1 - scan.progress)));
  return (
    <>
      <View
        style={{
          height: 340,
          borderRadius: radius.xl,
          overflow: "hidden",
          backgroundColor: "#000",
          borderWidth: 3,
          borderColor: scan.running ? color.accent.calm : "rgba(255,255,255,0.08)",
        }}
      >
        <PpgCameraView
          style={{ flex: 1 }}
          active={scan.running}
          facing="front"
          torch={false}
          roi="face"
          onSample={(e) => scan.onSample(e.nativeEvent)}
          onError={(e) => scan.setHint(e.nativeEvent.message)}
        />
        <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { alignItems: "center", justifyContent: "center" }]}>
          <View
            style={{
              width: 190,
              height: 250,
              borderRadius: 125,
              borderWidth: 2,
              borderColor: "rgba(255,255,255,0.55)",
              borderStyle: "dashed",
            }}
          />
        </View>
        {scan.running ? (
          <View style={{ position: "absolute", top: 12, right: 12, backgroundColor: color.bg.overlay, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ color: color.text.primary, fontWeight: "700" }}>{seconds}s</Text>
          </View>
        ) : null}
      </View>

      <View style={{ height: 8, backgroundColor: color.bg.muted, borderRadius: 99 }}>
        <View style={{ width: `${Math.round(scan.progress * 100)}%`, height: 8, backgroundColor: color.accent.calm, borderRadius: 99 }} />
      </View>
      <Body muted>{scan.running ? scan.hint : "Face soft, even light. Rest your phone or hold it at eye level. Breathe normally and stay still for 30 seconds."}</Body>
      {Platform.OS === "web" ? <Body muted>Web preview uses a demo signal. A real check needs the iOS or Android app.</Body> : null}
      {scan.result && !scan.result.ok ? (
        <Card style={{ borderColor: "rgba(224,177,90,0.4)" }}>
          <Body>{scan.result.reason}</Body>
        </Card>
      ) : null}

      <View style={{ marginTop: "auto", gap: 10 }}>
        {scan.running ? (
          <PrimaryButton label="Stop" tone="muted" onPress={scan.stop} />
        ) : (
          <PrimaryButton label={scan.result ? "Try again" : "Start mind check"} onPress={() => void scan.start()} />
        )}
      </View>
    </>
  );
}

function QuestionsStage({
  answers,
  setAnswers,
  onDone,
}: {
  answers: Record<string, number>;
  setAnswers: (a: Record<string, number>) => void;
  onDone: () => void;
}) {
  const complete = MIND_QUESTIONS.every((q) => answers[q.id] != null);
  const high = (answers.nervous ?? 0) + (answers.worry ?? 0) >= 5;
  return (
    <>
      <Body muted>Signals captured. Two quick questions so we can tell stress from anxiety. Answer for this moment.</Body>
      {MIND_QUESTIONS.map((q) => (
        <Card key={q.id} style={{ gap: 12 }}>
          <Text style={{ color: color.text.primary, fontSize: 16, fontWeight: "600", lineHeight: 22 }}>{q.text}</Text>
          <View style={{ gap: 8 }}>
            {ANSWERS.map((label, value) => {
              const active = answers[q.id] === value;
              return (
                <Pressable
                  key={label}
                  onPress={() => setAnswers({ ...answers, [q.id]: value })}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    padding: 12,
                    borderRadius: radius.md,
                    backgroundColor: active ? "rgba(139,124,255,0.18)" : color.bg.muted,
                    borderWidth: 1,
                    borderColor: active ? color.accent.calm : "transparent",
                  }}
                >
                  <Ionicons name={active ? "radio-button-on" : "radio-button-off"} size={18} color={active ? color.accent.calm : color.text.muted} />
                  <Text style={{ color: color.text.primary, fontWeight: active ? "700" : "500" }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
      {high ? <CrisisNote /> : null}
      <View style={{ marginTop: "auto" }}>
        <PrimaryButton label="See my results" disabled={!complete} onPress={onDone} />
      </View>
    </>
  );
}

function ResultStage({ mind, bpm, breaths, onAgain }: { mind: MindResult; bpm: number; breaths: number | null; onAgain: () => void }) {
  return (
    <>
      <LinearGradient
        colors={["#1B1535", "#0B1020"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: radius.xl, padding: space.px20, gap: space.px16 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          <Gauge value={mind.stress} label="Stress" caption={mind.stressLevel} stroke={LEVEL_COLOR[mind.stressLevel]} size={140} />
          <Gauge value={mind.anxiety} label="Anxiety" caption={mind.anxietyLevel} stroke={LEVEL_COLOR[mind.anxietyLevel]} size={140} />
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <MiniStat icon="leaf-outline" tint={color.status.ok} label="Calm" value={`${mind.calm}`} />
          <MiniStat icon="flash-outline" tint={color.status.watch} label="Energy" value={`${mind.energy}`} />
          <MiniStat icon="heart-outline" tint={color.accent.pulse} label="Pulse" value={`${bpm}`} />
          <MiniStat icon="cloud-outline" tint={color.accent.glow} label="Breaths" value={breaths != null ? `${breaths}` : "—"} />
        </View>
      </LinearGradient>

      <Card style={{ gap: 8 }}>
        <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16 }}>What we saw</Text>
        {mind.drivers.map((d) => (
          <View key={d} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
            <Ionicons name="ellipse" size={6} color={color.accent.calm} style={{ marginTop: 8 }} />
            <Body muted>{d}</Body>
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <Ionicons name="ellipse" size={6} color={color.accent.calm} style={{ marginTop: 8 }} />
          <Body muted>{`You rated how anxious you feel ${mind.selfReport} out of 6`}</Body>
        </View>
      </Card>

      <Pressable onPress={() => router.replace(mind.suggestion.route)}>
        <Card style={{ flexDirection: "row", gap: 12, alignItems: "center", borderColor: "rgba(92,225,230,0.3)" }}>
          <Ionicons name={mind.suggestion.route === "/breathe" ? "leaf" : "timer-outline"} size={26} color={color.accent.glow} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16 }}>{mind.suggestion.title}</Text>
            <Body muted>{mind.suggestion.body}</Body>
          </View>
          <Ionicons name="chevron-forward" size={18} color={color.text.muted} />
        </Card>
      </Pressable>

      {mind.anxietyLevel === "High" ? <CrisisNote /> : null}
      <Text style={{ color: color.text.muted, fontSize: 12, lineHeight: 17 }}>{MIND_CHECK_NOTE}</Text>

      <View style={{ gap: 10, marginTop: "auto" }}>
        <PrimaryButton label="Check again" tone="muted" onPress={onAgain} />
        <PrimaryButton label="Done" tone="glow" onPress={() => router.back()} />
      </View>
    </>
  );
}

function MiniStat({ icon, tint, label, value }: { icon: keyof typeof Ionicons.glyphMap; tint: string; label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 10, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.04)" }}>
      <Ionicons name={icon} size={16} color={tint} />
      <Text style={{ color: color.text.primary, fontWeight: "800", fontSize: 17 }}>{value}</Text>
      <Text style={{ color: color.text.muted, fontSize: 11 }}>{label}</Text>
    </View>
  );
}
