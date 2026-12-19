import { useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";

import { Card, Eyebrow, ListRow, PrimaryButton, SectionHeader } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { healthStoreName, openHealthSettings } from "@/health";
import { connectHealth } from "@/health/connect";
import { useHealthSync } from "@/health/useHealthSync";
import { PRIVACY_URL, TERMS_URL } from "@/legal/copy";
import { cancelDailyReminder, requestReminderPermission, scheduleDailyReminder } from "@/reminders/local";
import { useAppStore } from "@/store/appStore";
import { BREATH_SOUNDS } from "@/store/types";

const SYNCED = ["Heart rate", "HRV", "Resting HR", "Sleep", "Steps", "Activity rings", "Workouts", "Blood oxygen", "Breathing", "VO₂ max", "Mindful minutes", "Blood pressure", "Temperature", "Weight", "Noise"];

export default function YouScreen() {
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const resetAll = useAppStore((s) => s.resetAll);
  const scans = useAppStore((s) => s.scans);
  const journal = useAppStore((s) => s.journal);
  const snapshotAt = useAppStore((s) => s.snapshotAt);
  const snapshot = useAppStore((s) => s.snapshot);
  const { refresh } = useHealthSync();
  const [busy, setBusy] = useState(false);
  const support = (Constants.expoConfig?.extra as { supportEmail?: string } | undefined)?.supportEmail;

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

  async function connect() {
    setBusy(true);
    try {
      const ok = await connectHealth();
      setSettings({ healthConnected: ok });
      if (ok) await refresh(true);
    } finally {
      setBusy(false);
    }
  }

  const openWeb = (url: string) =>
    void WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      controlsColor: color.accent.pulse,
    });

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 48 }}>
        <Eyebrow>You</Eyebrow>

        <LinearGradient colors={["#2A0F1E", "#0E1424"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xl, padding: space.px20, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: color.accent.pulseSoft, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="pulse" size={30} color={color.accent.pulse} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.text.primary, fontSize: 22, fontWeight: "800" }}>Mind Pulse+</Text>
              <Text style={{ color: color.text.secondary, marginTop: 2 }}>All data stays on this device</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <ProfileStat value={scans.filter((s) => s.mode === "face").length} label="Mind checks" />
            <ProfileStat value={scans.filter((s) => s.mode === "finger").length} label="Heart scans" />
            <ProfileStat value={journal.length} label="Reflections" />
          </View>
        </LinearGradient>

        <SectionHeader title="Health data" />
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(255,75,110,0.16)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={Platform.OS === "android" ? "fitness" : "heart"} size={22} color={color.accent.pulse} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16 }}>{healthStoreName()}</Text>
              <Text style={{ color: settings.healthConnected ? color.status.ok : color.text.muted, fontSize: 12, fontWeight: "600", marginTop: 2 }}>
                {settings.healthConnected
                  ? `Connected${snapshotAt ? ` · synced ${new Date(snapshotAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""}`
                  : "Not connected"}
              </Text>
            </View>
          </View>
          <Text style={{ color: color.text.secondary, fontSize: 13, lineHeight: 19 }}>
            {Platform.OS === "android"
              ? "Works with any watch or app that syncs to Health Connect — Galaxy Watch (Samsung Health), Pixel Watch & Fitbit, Wear OS, Garmin, Oura, Withings and more."
              : `Includes everything your iPhone and Apple Watch write to ${healthStoreName()}:`}
          </Text>
          {snapshot?.sources?.length ? (
            <View style={{ gap: 6 }}>
              {snapshot.sources.map((s) => (
                <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="watch-outline" size={16} color={color.status.ok} />
                  <Text style={{ color: color.text.primary, fontWeight: "600" }}>{s}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(Platform.OS === "android" ? SYNCED.filter((s) => !["Mindful minutes", "Noise", "Activity rings"].includes(s)) : SYNCED).map((s) => (
              <View key={s} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: color.bg.muted }}>
                <Text style={{ color: color.text.secondary, fontSize: 11, fontWeight: "600" }}>{s}</Text>
              </View>
            ))}
          </View>
          <PrimaryButton
            label={busy ? "Connecting…" : settings.healthConnected ? "Sync now" : "Connect"}
            tone={settings.healthConnected ? "muted" : "pulse"}
            onPress={() => void connect()}
          />
          {settings.healthConnected ? (
            <Pressable onPress={() => void openHealthSettings()} hitSlop={8} style={{ alignSelf: "center" }}>
              <Text style={{ color: color.accent.glow, fontWeight: "700" }}>Manage permissions</Text>
            </Pressable>
          ) : null}
        </Card>

        <SectionHeader title="Reminders & sound" />
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Ionicons name="notifications-outline" size={20} color={color.status.watch} />
              <Text style={{ color: color.text.primary, fontWeight: "600", fontSize: 15 }}>Daily check-in reminder</Text>
            </View>
            <Switch value={settings.reminderEnabled} onValueChange={(v) => void toggleReminder(v)} trackColor={{ true: color.accent.pulse }} />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[8, 13, 20, 21, 22].map((h) => {
              const active = settings.reminderHour === h;
              return (
                <Pressable
                  key={h}
                  onPress={() => {
                    setSettings({ reminderHour: h, reminderMinute: 0 });
                    if (settings.reminderEnabled) void scheduleDailyReminder(h, 0);
                  }}
                  style={{ flex: 1, paddingVertical: 8, alignItems: "center", backgroundColor: active ? color.accent.pulse : color.bg.muted, borderRadius: 10 }}
                >
                  <Text style={{ color: active ? color.text.inverse : color.text.primary, fontWeight: "700", fontSize: 13 }}>{`${h}:00`}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.06)" }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="musical-notes-outline" size={20} color={color.accent.glow} />
            <Text style={{ color: color.text.primary, fontWeight: "600", fontSize: 15 }}>Breathing sound</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {BREATH_SOUNDS.map((s) => {
              const active = settings.breathSound === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => setSettings({ breathSound: s })}
                  style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, backgroundColor: active ? color.accent.glow : color.bg.muted }}
                >
                  <Text style={{ color: active ? color.text.inverse : color.text.secondary, fontWeight: "600", textTransform: "capitalize" }}>{s}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <SectionHeader title="Legal & support" />
        <Card style={{ paddingVertical: 4 }}>
          <ListRow icon="shield-checkmark-outline" tint={color.status.info} title="Wellness disclaimer" subtitle="What our scores can and can't tell you" onPress={() => router.push("/legal/disclaimer")} />
          <ListRow icon="lock-closed-outline" tint={color.status.ok} title="Privacy" subtitle="How your data stays on device" onPress={() => router.push("/legal/privacy")} />
          <ListRow icon="document-text-outline" tint={color.accent.calm} title="Terms of use" onPress={() => router.push("/legal/terms")} />
          <ListRow icon="globe-outline" tint={color.accent.glow} title="Privacy policy" subtitle="Full policy on the web" external onPress={() => openWeb(PRIVACY_URL)} />
          <ListRow icon="globe-outline" tint={color.accent.glow} title="Terms of service" subtitle="Full terms on the web" external onPress={() => openWeb(TERMS_URL)} />
          {support ? (
            <ListRow icon="mail-outline" tint={color.status.watch} title="Contact support" subtitle={support} external last onPress={() => void Linking.openURL(`mailto:${support}?subject=Mind%20Pulse%2B%20support`)} />
          ) : null}
        </Card>

        <Pressable
          onPress={() =>
            Alert.alert("Reset all data?", "Journal, scans, trends and scores on this device will be deleted.", [
              { text: "Cancel", style: "cancel" },
              { text: "Reset", style: "destructive", onPress: resetAll },
            ])
          }
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 14,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: "rgba(255,107,107,0.35)",
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Ionicons name="trash-outline" size={18} color={color.status.alert} />
          <Text style={{ color: color.status.alert, fontWeight: "700" }}>Reset all data</Text>
        </Pressable>

        <Text style={{ color: color.text.muted, fontSize: 12, textAlign: "center" }}>
          Mind Pulse+ {Constants.expoConfig?.version ?? "3.0.0"} · General wellness only, not a medical device
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProfileStat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.05)" }}>
      <Text style={{ color: color.text.primary, fontWeight: "800", fontSize: 20 }}>{value}</Text>
      <Text style={{ color: color.text.muted, fontSize: 11, marginTop: 2 }}>{label}</Text>
    </View>
  );
}
