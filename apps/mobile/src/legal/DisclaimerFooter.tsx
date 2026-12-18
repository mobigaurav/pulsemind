import { Text } from "react-native";

import { color } from "@/design/tokens";
import { WELLNESS_DISCLAIMER_SHORT } from "./copy";

export function DisclaimerFooter() {
  return (
    <Text style={{ color: color.text.muted, fontSize: 12, lineHeight: 16, textAlign: "center" }}>
      {WELLNESS_DISCLAIMER_SHORT}
    </Text>
  );
}
