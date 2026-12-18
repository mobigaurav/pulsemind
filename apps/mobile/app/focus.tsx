import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { PrimaryButton } from "@/design/ui";
import { color, space } from "@/design/tokens";

export default function FocusScreen() {
  const [minutes, setMinutes] = useState(5);
  const [left, setLeft] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const ends = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => stop(), []);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    ends.current = null;
    setRunning(false);
  }

  function start() {
    stop();
    ends.current = Date.now() + minutes * 60_000;
    setRunning(true);
    timer.current = setInterval(() => {
      if (!ends.current) return;
      const remain = Math.max(0, Math.ceil((ends.current - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) {
        stop();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 200);
  }

  function reset(next = minutes) {
    stop();
    setMinutes(next);
    setLeft(next * 60);
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas, padding: space.px20 }}>
      <Text style={{ color: color.text.primary, fontSize: 28, fontWeight: "700" }}>Focus</Text>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
        {[5, 10, 15, 25].map((m) => (
          <Pressable key={m} onPress={() => reset(m)} style={{ padding: 10, borderRadius: 10, backgroundColor: minutes === m ? color.accent.calm : color.bg.muted }}>
            <Text style={{ color: color.text.primary }}>{m}m</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: color.text.primary, fontSize: 64, fontVariant: ["tabular-nums"], fontWeight: "600" }}>
          {mm}:{ss}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <PrimaryButton label={running ? "Pause" : "Start"} onPress={() => (running ? stop() : start())} />
        <PrimaryButton label="Reset" tone="muted" onPress={() => reset()} />
        <PrimaryButton label="Close" tone="glow" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
