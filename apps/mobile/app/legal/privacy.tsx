import { Fragment } from "react";
import { ScrollView } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { PRIVACY_SECTIONS } from "@/legal/copy";

export default function PrivacyScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <Stack.Screen options={{ headerShown: true, title: "Privacy", headerStyle: { backgroundColor: color.bg.canvas }, headerTintColor: color.text.primary }} />
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16 }}>
        <Title>Privacy</Title>
        {PRIVACY_SECTIONS.map((s) => (
          <Fragment key={s.title}>
            <Body>{s.title}</Body>
            <Body muted>{s.body}</Body>
          </Fragment>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
