import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, PrimaryButton, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { CRISIS_COPY, WELLNESS_DISCLAIMER } from "@/legal/copy";
import { useAppStore } from "@/store/appStore";

export default function DisclaimerScreen() {
  const [ok, setOk] = useState(false);
  const accept = useAppStore((s) => s.acceptDisclaimer);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px24, gap: space.px16 }}>
        <Text style={{ color: color.accent.glow, fontWeight: "700", letterSpacing: 1.4 }}>MIND PULSE+</Text>
        <Title>Before we begin</Title>
        <Body muted>{WELLNESS_DISCLAIMER}</Body>
        <Body muted>{CRISIS_COPY}</Body>
        <Pressable onPress={() => setOk((v) => !v)} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: color.accent.pulse,
              backgroundColor: ok ? color.accent.pulse : "transparent",
              marginTop: 2,
            }}
          />
          <Text style={{ color: color.text.primary, flex: 1, lineHeight: 22 }}>
            I understand Mind Pulse+ is not a medical device and not for emergencies.
          </Text>
        </Pressable>
        <PrimaryButton
          label="Continue"
          disabled={!ok}
          onPress={() => {
            accept();
            router.replace("/onboarding/intro");
          }}
        />
        <Pressable onPress={() => router.push("/legal/privacy")}>
          <Text style={{ color: color.accent.glow, textAlign: "center" }}>Privacy</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
