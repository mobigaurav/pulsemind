import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { color, radius } from "@/design/tokens";
import { WELLNESS_DISCLAIMER_SHORT } from "./copy";

export function DisclaimerFooter() {
  return (
    <Pressable
      onPress={() => router.push("/legal/disclaimer")}
      accessibilityRole="link"
      accessibilityLabel="Read the full wellness disclaimer"
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 10,
        alignItems: "center",
        padding: 12,
        borderRadius: radius.md,
        backgroundColor: color.bg.surface,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.06)",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name="shield-checkmark-outline" size={18} color={color.status.info} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: color.text.secondary, fontSize: 12, lineHeight: 16 }}>{WELLNESS_DISCLAIMER_SHORT}</Text>
        <Text style={{ color: color.accent.glow, fontSize: 12, fontWeight: "700", marginTop: 4 }}>
          Read the full disclaimer
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={color.text.muted} />
    </Pressable>
  );
}
