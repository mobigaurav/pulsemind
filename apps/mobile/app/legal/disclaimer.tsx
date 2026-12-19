import type { ComponentProps } from "react";
import { ScrollView, Text, View } from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import {
  CRISIS_COPY,
  MIND_CHECK_NOTE,
  SCAN_NOTE,
  STRESS_SCORE_NOTE,
  WELLNESS_DISCLAIMER,
} from "@/legal/copy";

const SECTIONS: { icon: ComponentProps<typeof Ionicons>["name"]; tint: string; title: string; body: string }[] = [
  { icon: "leaf-outline", tint: color.status.ok, title: "Wellness, not medicine", body: WELLNESS_DISCLAIMER },
  { icon: "pulse-outline", tint: color.accent.pulse, title: "Stress score", body: STRESS_SCORE_NOTE },
  { icon: "finger-print-outline", tint: color.accent.glow, title: "Pulse scans", body: SCAN_NOTE },
  { icon: "happy-outline", tint: color.accent.calm, title: "Face mind check", body: MIND_CHECK_NOTE },
];

export default function DisclaimerLegal() {
  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Wellness disclaimer",
          headerStyle: { backgroundColor: color.bg.canvas },
          headerTintColor: color.text.primary,
        }}
      />
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 40 }}>
        <Title>Before you rely on a number</Title>
        {SECTIONS.map((s) => (
          <Card key={s.title} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: `${s.tint}22`, alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name={s.icon} size={18} color={s.tint} />
              </View>
              <Text style={{ color: color.text.primary, fontSize: 16, fontWeight: "700" }}>{s.title}</Text>
            </View>
            <Body muted>{s.body}</Body>
          </Card>
        ))}
        <Card style={{ gap: 12, borderColor: "rgba(255,107,107,0.35)" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="alert-circle" size={22} color={color.status.alert} />
            <Text style={{ color: color.text.primary, fontSize: 16, fontWeight: "700" }}>In an emergency</Text>
          </View>
          <Body muted>{CRISIS_COPY}</Body>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
