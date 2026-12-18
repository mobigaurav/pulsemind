import { type ReactNode } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { color, radius, space, type } from "./tokens";

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ flex: 1, backgroundColor: color.bg.canvas }, style]}>{children}</View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View
      style={[
        {
          backgroundColor: color.bg.surface,
          borderRadius: radius.lg,
          padding: space.px16,
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.04)",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Eyebrow({ children }: { children: string }) {
  return (
    <Text
      style={{
        color: color.text.muted,
        fontSize: type.caption.size,
        letterSpacing: 1.6,
        textTransform: "uppercase",
        fontWeight: "700",
      }}
    >
      {children}
    </Text>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text style={{ color: color.text.primary, fontSize: type.display.lg.size, fontWeight: "700", letterSpacing: -0.6 }}>
      {children}
    </Text>
  );
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <Text style={{ color: muted ? color.text.secondary : color.text.primary, fontSize: type.body.md.size, lineHeight: type.body.md.line }}>
      {children}
    </Text>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  tone = "pulse",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "pulse" | "glow" | "muted";
}) {
  const bg = tone === "glow" ? color.accent.glow : tone === "muted" ? color.bg.muted : color.accent.pulse;
  const fg = tone === "muted" ? color.text.primary : color.text.inverse;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: bg,
        opacity: disabled ? 0.45 : 1,
        borderRadius: radius.md,
        minHeight: 52,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: space.px16,
      }}
    >
      <Text style={{ color: fg, fontWeight: "700", fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function PulseHero({ children }: { children: ReactNode }) {
  return (
    <LinearGradient colors={["#1A1020", "#07090F"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xl, padding: space.px20 }}>
      {children}
    </LinearGradient>
  );
}

export function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <Card style={{ flex: 1, minWidth: "46%" }}>
      <Text style={{ color: color.text.muted, fontSize: 12, fontWeight: "600" }}>{label}</Text>
      <Text style={{ color: color.text.primary, fontSize: 26, fontWeight: "700", marginTop: 6 }}>
        {value}
        {unit ? <Text style={{ color: color.text.muted, fontSize: 13 }}> {unit}</Text> : null}
      </Text>
    </Card>
  );
}
