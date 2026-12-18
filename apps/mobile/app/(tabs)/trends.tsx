import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Polyline } from "react-native-svg";

import { Body, Card, Eyebrow, Title } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { lastNDays, useAppStore } from "@/store/appStore";

export default function TrendsScreen() {
  const days = lastNDays(useAppStore((s) => s.days), 7);
  const scores = days.map((d) => d.stressScore).filter((n): n is number => n != null);
  const points = days
    .map((d, i) => {
      const x = (i / Math.max(1, days.length - 1)) * 300;
      const y = 110 - ((d.stressScore ?? 0) / 100) * 90;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16 }}>
        <Eyebrow>Trends</Eyebrow>
        <Title>Last 7 days</Title>
        <Card>
          <Body muted>Stress estimate</Body>
          {days.length < 2 ? (
            <Body>Scan or connect health data for a few days to see a trend.</Body>
          ) : (
            <Svg width="100%" height="120" viewBox="0 0 300 120">
              <Polyline points={points} fill="none" stroke={color.accent.pulse} strokeWidth="3" />
            </Svg>
          )}
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {days.map((d) => (
              <Text key={d.date} style={{ color: color.text.muted, fontSize: 11 }}>
                {d.date.slice(8)}
              </Text>
            ))}
          </View>
        </Card>
        {scores.length ? (
          <Card>
            <Body>
              Average {Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)} · low {Math.min(...scores)} · high {Math.max(...scores)}
            </Body>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
