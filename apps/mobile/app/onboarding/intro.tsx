import { useState, type ComponentProps } from "react";
import { Platform, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, PrimaryButton, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { DisclaimerFooter } from "@/legal/DisclaimerFooter";
import { healthStoreName } from "@/health";
import { connectHealth } from "@/health/connect";
import { useAppStore } from "@/store/appStore";

const WATCHES =
  Platform.OS === "android"
    ? "Galaxy Watch, Pixel Watch, Fitbit, Garmin, Oura and other apps that sync to Health Connect"
    : "your iPhone and Apple Watch";

const PAGES: { icon: ComponentProps<typeof Ionicons>["name"]; tint: string; title: string; body: string }[] = [
  {
    icon: "finger-print",
    tint: color.accent.pulse,
    title: "Two scans, two answers",
    body: "A fingertip heart scan measures heart rate and HRV. A 30-second face mind check estimates stress, anxiety, calm and breathing.",
  },
  {
    icon: "watch-outline",
    tint: color.accent.glow,
    title: "Your watch, in one place",
    body: `Sleep, activity, workouts, heart, blood oxygen and more from ${WATCHES}, with trends over 30 days.`,
  },
  {
    icon: "newspaper-outline",
    tint: color.accent.calm,
    title: "Breathe, reflect, stay informed",
    body: "Guided breathing, a reflection journal and daily health news. No account required; your data stays on this phone.",
  },
];

export default function IntroScreen() {
  const [page, setPage] = useState(0);
  const complete = useAppStore((s) => s.completeOnboarding);
  const setSettings = useAppStore((s) => s.setSettings);
  const last = page === PAGES.length - 1;
  const p = PAGES[page];

  async function finish(connect: boolean) {
    if (connect) {
      const ok = await connectHealth();
      setSettings({ healthConnected: ok });
    }
    complete();
    router.replace("/(tabs)");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas, padding: space.px24, justifyContent: "space-between" }}>
      <View style={{ gap: space.px16, marginTop: space.px32 }}>
        <Text style={{ color: color.accent.pulse, fontWeight: "700" }}>
          {page + 1} / {PAGES.length}
        </Text>
        <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: `${p.tint}22`, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={p.icon} size={36} color={p.tint} />
        </View>
        <Title>{p.title}</Title>
        <Body muted>{p.body}</Body>
      </View>
      <View style={{ gap: space.px12 }}>
        {last ? (
          <>
            <PrimaryButton label={Platform.OS === "android" ? "Connect your watch" : `Connect ${healthStoreName()}`} onPress={() => void finish(true)} />
            <PrimaryButton label="Skip for now" tone="muted" onPress={() => void finish(false)} />
          </>
        ) : (
          <PrimaryButton label="Next" onPress={() => setPage((n) => n + 1)} />
        )}
        <DisclaimerFooter />
      </View>
    </SafeAreaView>
  );
}
