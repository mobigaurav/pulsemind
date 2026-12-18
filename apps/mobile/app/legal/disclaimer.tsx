import { ScrollView } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { CRISIS_COPY, STRESS_SCORE_NOTE, SCAN_NOTE, WELLNESS_DISCLAIMER } from "@/legal/copy";

export default function DisclaimerLegal() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <Stack.Screen options={{ headerShown: true, title: "Disclaimer", headerStyle: { backgroundColor: color.bg.canvas }, headerTintColor: color.text.primary }} />
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16 }}>
        <Title>Important</Title>
        <Body muted>{WELLNESS_DISCLAIMER}</Body>
        <Body muted>{STRESS_SCORE_NOTE}</Body>
        <Body muted>{SCAN_NOTE}</Body>
        <Body muted>{CRISIS_COPY}</Body>
      </ScrollView>
    </SafeAreaView>
  );
}
