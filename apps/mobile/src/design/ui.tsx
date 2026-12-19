import { type ComponentProps, type ReactNode } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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

type IconName = ComponentProps<typeof Ionicons>["name"];

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.px8 }}>
      <Text style={{ color: color.text.primary, fontSize: type.title.md.size, fontWeight: "700" }}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={{ color: color.accent.glow, fontWeight: "700" }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function StatTile({
  icon,
  tint,
  label,
  value,
  unit,
  hint,
}: {
  icon: IconName;
  tint: string;
  label: string;
  value: string;
  unit?: string;
  hint?: string;
}) {
  return (
    <Card style={{ flex: 1, minWidth: "46%", gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 9,
            backgroundColor: `${tint}26`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={16} color={tint} />
        </View>
        <Text style={{ color: color.text.secondary, fontSize: 12, fontWeight: "600", flexShrink: 1 }} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={{ color: color.text.primary, fontSize: 24, fontWeight: "700" }}>
        {value}
        {unit ? <Text style={{ color: color.text.muted, fontSize: 13, fontWeight: "600" }}> {unit}</Text> : null}
      </Text>
      {hint ? <Text style={{ color: color.text.muted, fontSize: 11 }}>{hint}</Text> : null}
    </Card>
  );
}

export function ListRow({
  icon,
  tint = color.accent.glow,
  title,
  subtitle,
  external,
  onPress,
  last,
}: {
  icon: IconName;
  tint?: string;
  title: string;
  subtitle?: string;
  external?: boolean;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        opacity: pressed ? 0.6 : 1,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: "rgba(255,255,255,0.06)",
      })}
    >
      <View
        style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: `${tint}22`, alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: color.text.primary, fontSize: 15, fontWeight: "600" }}>{title}</Text>
        {subtitle ? <Text style={{ color: color.text.muted, fontSize: 12, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
      <Ionicons name={external ? "open-outline" : "chevron-forward"} size={18} color={color.text.muted} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: radius.pill,
        backgroundColor: active ? color.accent.pulse : color.bg.muted,
      }}
    >
      <Text style={{ color: active ? color.text.inverse : color.text.secondary, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </Pressable>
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
