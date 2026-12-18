import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, PrimaryButton, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { DisclaimerFooter } from "@/legal/DisclaimerFooter";
import { healthStoreName, requestHealthPermissions } from "@/health";
import { useAppStore } from "@/store/appStore";

const PAGES = [
  { title: "Your pulse, on demand", body: "Read heart rate with a fingertip scan or a face pulse scan. Estimates stay on this phone." },
  { title: "Stress against your baseline", body: "The score learns your recent HRV and heart rate. It is a wellness estimate, not a diagnosis." },
  { title: "Breathe, journal, repeat", body: "Guided breathing, a mood journal, and a daily reminder. No account required." },
];

export default function IntroScreen() {
  const [page, setPage] = useState(0);
  const complete = useAppStore((s) => s.completeOnboarding);
  const setSettings = useAppStore((s) => s.setSettings);
  const last = page === PAGES.length - 1;

  async function finish(connect: boolean) {
    if (connect) {
      const ok = await requestHealthPermissions();
      setSettings({ healthConnected: ok });
    }
    complete();
    router.replace("/(tabs)");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas, padding: space.px24, justifyContent: "space-between" }}>
      <View style={{ gap: space.px16, marginTop: space.px32 }}>
        <Text style={{ color: color.accent.pulse, fontWeight: "700" }}>{page + 1} / {PAGES.length}</Text>
        <Title>{PAGES[page].title}</Title>
        <Body muted>{PAGES[page].body}</Body>
      </View>
      <View style={{ gap: space.px12 }}>
        {last ? (
          <>
            <PrimaryButton label={`Connect ${healthStoreName()}`} onPress={() => void finish(true)} />
            <PrimaryButton label="Skip for now" tone="muted" onPress={() => void finish(false)} />
          </>
        ) : (
          <PrimaryButton label="Next" onPress={() => setPage((p) => p + 1)} />
        )}
        <DisclaimerFooter />
      </View>
    </SafeAreaView>
  );
}
