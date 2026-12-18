import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Body, Card, Eyebrow, Title } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { SCAN_NOTE } from "@/legal/copy";
import { useAppStore } from "@/store/appStore";

export default function ScanHub() {
  const scans = useAppStore((s) => s.scans);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16 }}>
        <Eyebrow>Pulse scan</Eyebrow>
        <Title>Read your pulse</Title>
        <Body muted>{SCAN_NOTE}</Body>

        <ScanCard
          icon="finger-print"
          title="Fingertip scan"
          body="Cover the rear camera and flash. About 15 seconds. Strongest signal."
          onPress={() => router.push("/scan/finger")}
        />
        <ScanCard
          icon="happy-outline"
          title="Face pulse scan"
          body="Hold the front camera at eye level in even light. About 20 seconds. Estimates heart rate from subtle skin color change."
          onPress={() => router.push("/scan/face")}
        />

        {scans.slice(0, 5).map((s) => (
          <Card key={s.id}>
            <Text style={{ color: color.text.primary, fontWeight: "700" }}>{s.bpm} bpm</Text>
            <Body muted>
              {s.mode} · {new Date(s.at).toLocaleString()} · quality {Math.round(s.quality * 100)}%
            </Body>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function ScanCard({
  icon,
  title,
  body,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress}>
      <Card style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: radius.md,
            backgroundColor: color.accent.pulseSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={26} color={color.accent.pulse} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 17 }}>{title}</Text>
          <Body muted>{body}</Body>
        </View>
      </Card>
    </Pressable>
  );
}
