import { Text, View } from "react-native";

import { color, radius, space } from "@/design/tokens";
import { CRISIS_COPY } from "./copy";

export function CrisisNote() {
  return (
    <View
      style={{
        backgroundColor: "rgba(255,107,107,0.12)",
        borderRadius: radius.md,
        padding: space.px16,
        gap: space.px8,
      }}
    >
      <Text style={{ color: color.status.alert, fontWeight: "700", fontSize: 14 }}>In a crisis?</Text>
      <Text style={{ color: color.text.secondary, fontSize: 13, lineHeight: 18 }}>{CRISIS_COPY}</Text>
    </View>
  );
}
