import { useState, type ComponentProps } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Chip, Eyebrow, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { healthStoreName } from "@/health";
import { useHealthSync } from "@/health/useHealthSync";
import { calendarDays, useAppStore } from "@/store/appStore";
import type { DailyVitals } from "@/store/types";
import { BarChart, LineChart, type Point } from "@/viz/charts";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Key = keyof Omit<DailyVitals, "date">;

const RANGES = [7, 14, 30] as const;

interface Series {
  key: Key;
  title: string;
  icon: IconName;
  tint: string;
  unit: string;
  kind: "line" | "bar";
  goal?: number;
  band?: [number, number];
  lowerIsBetter?: boolean;
  digits?: number;
  total?: boolean;
}

const SERIES: Series[] = [
  { key: "stressScore", title: "Stress estimate", icon: "pulse", tint: color.accent.pulse, unit: "", kind: "line", lowerIsBetter: true },
  { key: "anxietyScore", title: "Anxiety (mind checks)", icon: "happy-outline", tint: color.accent.calm, unit: "", kind: "line", lowerIsBetter: true },
  { key: "restingHeartRate", title: "Resting heart rate", icon: "heart", tint: "#FF8FA3", unit: "bpm", kind: "line", lowerIsBetter: true },
  { key: "hrvMs", title: "Heart rate variability", icon: "analytics", tint: color.accent.calm, unit: "ms", kind: "line" },
  { key: "sleepHours", title: "Sleep", icon: "bed", tint: color.status.info, unit: "h", kind: "bar", goal: 8, digits: 1 },
  { key: "steps", title: "Steps", icon: "footsteps", tint: "#FFB86B", unit: "", kind: "bar", goal: 8000, total: true },
  { key: "activeEnergyKcal", title: "Active energy", icon: "flame", tint: "#FF3B5C", unit: "kcal", kind: "bar", total: true },
  { key: "exerciseMinutes", title: "Exercise", icon: "barbell", tint: "#B4FF39", unit: "min", kind: "bar", goal: 30, total: true },
  { key: "respiratoryRate", title: "Respiratory rate", icon: "cloud", tint: "#9AD0FF", unit: "/min", kind: "line", band: [12, 20], digits: 1 },
];

export default function TrendsScreen() {
  const all = useAppStore((s) => s.days);
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const { busy, refresh } = useHealthSync();
  const days = calendarDays(all, range);
  const prev = calendarDays(all, range * 2).slice(0, range);

  const visible = SERIES.filter((s) => days.some((d) => d[s.key] != null));
  const hidden = SERIES.filter((s) => !visible.includes(s));

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView
        contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void refresh(true)} tintColor={color.accent.pulse} />}
      >
        <Eyebrow>Trends</Eyebrow>
        <Title>Your patterns</Title>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {RANGES.map((r) => (
            <Chip key={r} label={`${r} days`} active={range === r} onPress={() => setRange(r)} />
          ))}
        </View>

        {!visible.length ? (
          <Card style={{ gap: 8, alignItems: "center", paddingVertical: 28 }}>
            <Ionicons name="stats-chart" size={36} color={color.text.muted} />
            <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16 }}>No trend data yet</Text>
            <Body muted>{`Connect ${healthStoreName()} in the You tab, or run a heart scan or mind check. Charts fill in automatically.`}</Body>
          </Card>
        ) : null}

        {visible.map((s) => (
          <TrendCard key={s.key} series={s} days={days} prev={prev} range={range} />
        ))}

        {visible.length && hidden.length ? (
          <Body muted>{`No data yet for ${hidden.map((h) => h.title.toLowerCase()).join(", ")}.`}</Body>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function TrendCard({ series, days, prev, range }: { series: Series; days: DailyVitals[]; prev: DailyVitals[]; range: number }) {
  const values = days.map((d) => d[series.key] as number | null);
  const present = values.filter((v): v is number => v != null);
  const prevVals = prev.map((d) => d[series.key] as number | null).filter((v): v is number => v != null);
  const avg = present.length ? present.reduce((a, b) => a + b, 0) / present.length : null;
  const prevAvg = prevVals.length ? prevVals.reduce((a, b) => a + b, 0) / prevVals.length : null;
  const delta = avg != null && prevAvg != null && prevAvg !== 0 ? ((avg - prevAvg) / prevAvg) * 100 : null;
  const better = delta == null ? null : series.lowerIsBetter ? delta < 0 : delta > 0;

  const data: Point[] = days.map((d) => ({
    label: range <= 7 ? new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" }) : d.date.slice(8),
    value: d[series.key] as number | null,
  }));
  const digits = series.digits ?? 0;
  const show = (n: number) => (digits ? n.toFixed(digits) : Math.round(n).toLocaleString());

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: `${series.tint}26`, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={series.icon} size={16} color={series.tint} />
        </View>
        <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 15, flex: 1 }}>{series.title}</Text>
        {delta != null && Math.abs(delta) >= 1 ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 2,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 99,
              backgroundColor: better ? "rgba(61,220,151,0.14)" : "rgba(255,107,107,0.14)",
            }}
          >
            <Ionicons name={delta > 0 ? "arrow-up" : "arrow-down"} size={11} color={better ? color.status.ok : color.status.alert} />
            <Text style={{ color: better ? color.status.ok : color.status.alert, fontSize: 11, fontWeight: "700" }}>
              {Math.abs(Math.round(delta))}%
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
        <Text style={{ color: color.text.primary, fontSize: 28, fontWeight: "800" }}>{avg != null ? show(avg) : "—"}</Text>
        <Text style={{ color: color.text.muted, fontSize: 13 }}>
          {series.unit ? `${series.unit} ` : ""}avg
          {series.total && present.length ? ` · ${show(present.reduce((a, b) => a + b, 0))} total` : ""}
        </Text>
      </View>
      {series.kind === "bar" ? (
        <BarChart id={series.key} data={data} fill={series.tint} goal={series.goal} />
      ) : (
        <LineChart id={series.key} data={data} stroke={series.tint} band={series.band} floorZero={series.key === "stressScore" || series.key === "anxietyScore"} />
      )}
      {present.length > 1 ? (
        <Text style={{ color: color.text.muted, fontSize: 12 }}>
          Low {show(Math.min(...present))} · High {show(Math.max(...present))} · {present.length} of {days.length} days
        </Text>
      ) : null}
    </Card>
  );
}
