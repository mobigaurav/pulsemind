import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";

import { Body, Card, Eyebrow, PrimaryButton, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { healthStoreName, requestHealthPermissions } from "@/health";
import { DisclaimerFooter } from "@/legal/DisclaimerFooter";
import { PRIVACY_URL, TERMS_URL } from "@/legal/copy";
import { cancelDailyReminder, requestReminderPermission, scheduleDailyReminder } from "@/reminders/local";
import { useAppStore } from "@/store/appStore";
import { BREATH_SOUNDS } from "@/store/types";

export default function YouScreen() {
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const resetAll = useAppStore((s) => s.resetAll);
  const [busy, setBusy] = useState(false);

  async function toggleReminder(on: boolean) {
    if (on) {
      const ok = await requestReminderPermission();
      if (!ok) return;
      await scheduleDailyReminder(settings.reminderHour, settings.reminderMinute);
    } else {
      await cancelDailyReminder();
    }
    setSettings({ reminderEnabled: on });
  }

  async function connectHealth() {
    setBusy(true);
    try {
      const ok = await requestHealthPermissions();
      setSettings({ healthConnected: ok });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16 }}>
        <Eyebrow>You</Eyebrow>
        <Title>Settings</Title>

        <Card style={{ gap: 12 }}>
          <Body>{healthStoreName()}</Body>
          <Body muted>
            {settings.healthConnected
              ? "Connected. Pull to refresh on Today to update vitals."
              : "Optional. Used for sleep, steps, HRV and the stress estimate."}
          </Body>
          <PrimaryButton label={busy ? "Connecting…" : settings.healthConnected ? "Reconnect" : "Connect"} onPress={() => void connectHealth()} />
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Body>Daily reminder</Body>
            <Switch value={settings.reminderEnabled} onValueChange={(v) => void toggleReminder(v)} />
          </View>
          <Body muted>
            {String(settings.reminderHour).padStart(2, "0")}:{String(settings.reminderMinute).padStart(2, "0")}
          </Body>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[20, 21, 22].map((h) => (
              <Pressable
                key={h}
                onPress={() => {
                  setSettings({ reminderHour: h, reminderMinute: 0 });
                  if (settings.reminderEnabled) void scheduleDailyReminder(h, 0);
                }}
                style={{ padding: 10, backgroundColor: color.bg.muted, borderRadius: 10 }}
              >
                <Text style={{ color: color.text.primary }}>{h}:00</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={{ gap: 8 }}>
          <Body>Breathing sound</Body>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {BREATH_SOUNDS.map((s) => (
              <Pressable
                key={s}
                onPress={() => setSettings({ breathSound: s })}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  borderRadius: 99,
                  backgroundColor: settings.breathSound === s ? color.accent.pulse : color.bg.muted,
                }}
              >
                <Text style={{ color: settings.breathSound === s ? color.text.inverse : color.text.primary }}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={{ gap: 10 }}>
          <Pressable onPress={() => router.push("/legal/disclaimer")}>
            <Body>Wellness disclaimer</Body>
          </Pressable>
          <Pressable onPress={() => router.push("/legal/privacy")}>
            <Body>Privacy</Body>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(PRIVACY_URL)}>
            <Body muted>Privacy policy on the web</Body>
          </Pressable>
          <Pressable onPress={() => router.push("/legal/terms")}>
            <Body>Terms</Body>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(TERMS_URL)}>
            <Body muted>Terms on the web</Body>
          </Pressable>
          <Body muted>Mind Pulse+ {Constants.expoConfig?.version ?? "3.0.0"}</Body>
        </Card>

        <PrimaryButton
          label="Reset all data"
          tone="muted"
          onPress={() =>
            Alert.alert("Reset all data?", "Journal, scans and scores on this device will be deleted.", [
              { text: "Cancel", style: "cancel" },
              { text: "Reset", style: "destructive", onPress: resetAll },
            ])
          }
        />
        <DisclaimerFooter />
      </ScrollView>
    </SafeAreaView>
  );
}
