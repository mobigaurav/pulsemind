import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Body, Card, Eyebrow, SectionHeader, Title } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { levelFor } from "@/score/mind";
import { useAppStore } from "@/store/appStore";
import type { ScanRecord } from "@/store/types";

export default function ScanHub() {
  const scans = useAppStore((s) => s.scans);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 40 }}>
        <Eyebrow>Scan</Eyebrow>
        <Title>Check in with your body</Title>
        <Body muted>Two different scans, two different answers.</Body>

        <ScanCard
          gradient={["#3A0F1F", "#170A12"]}
          tint={color.accent.pulse}
          icon="finger-print"
          title="Heart scan"
          tag="Fingertip · 15 s"
          body="Cover the rear camera and flash. Measures heart rate and heart rate variability (HRV)."
          outputs={["Heart rate", "HRV"]}
          onPress={() => router.push("/scan/finger")}
        />
        <ScanCard
          gradient={["#1E1745", "#0D0B1F"]}
          tint={color.accent.calm}
          icon="happy-outline"
          title="Mind check"
          tag="Face · 30 s + 2 questions"
          body="Front camera reads pulse and breathing from your face, then two quick questions separate stress from anxiety."
          outputs={["Stress", "Anxiety", "Calm", "Energy", "Breathing"]}
          onPress={() => router.push("/scan/face")}
        />

        {scans.length ? <SectionHeader title="Recent" /> : null}
        {scans.slice(0, 8).map((s) => (
          <HistoryRow key={s.id} scan={s} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function HistoryRow({ scan }: { scan: ScanRecord }) {
  const face = scan.mode === "face";
  const when = new Date(scan.at).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: face ? "rgba(139,124,255,0.16)" : color.accent.pulseSoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={face ? "happy-outline" : "finger-print"} size={20} color={face ? color.accent.calm : color.accent.pulse} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: color.text.primary, fontWeight: "700" }}>
          {face && scan.mind
            ? `Stress ${levelFor(scan.mind.stress).toLowerCase()} · Anxiety ${levelFor(scan.mind.anxiety).toLowerCase()}`
            : `${scan.bpm} bpm${scan.rmssdMs != null ? ` · HRV ${Math.round(scan.rmssdMs)} ms` : ""}`}
        </Text>
        <Text style={{ color: color.text.muted, fontSize: 12, marginTop: 2 }}>
          {face ? "Mind check" : "Heart scan"} · {when}
        </Text>
      </View>
      {face && scan.mind ? (
        <Text style={{ color: color.accent.calm, fontWeight: "800", fontSize: 18 }}>{scan.mind.calm}</Text>
      ) : (
        <Text style={{ color: color.text.muted, fontSize: 12 }}>{Math.round(scan.quality * 100)}%</Text>
      )}
    </Card>
  );
}

function ScanCard({
  gradient,
  tint,
  icon,
  title,
  tag,
  body,
  outputs,
  onPress,
}: {
  gradient: [string, string];
  tint: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  tag: string;
  body: string;
  outputs: string[];
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xl, padding: space.px20, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 52, height: 52, borderRadius: radius.md, backgroundColor: `${tint}2E`, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={icon} size={26} color={tint} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: color.text.primary, fontWeight: "800", fontSize: 19 }}>{title}</Text>
            <Text style={{ color: tint, fontWeight: "700", fontSize: 12, marginTop: 2 }}>{tag}</Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={30} color={tint} />
        </View>
        <Body muted>{body}</Body>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {outputs.map((o) => (
            <View key={o} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.07)" }}>
              <Text style={{ color: color.text.secondary, fontSize: 12, fontWeight: "600" }}>{o}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </Pressable>
  );
}
