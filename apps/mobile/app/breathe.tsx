import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Audio } from "expo-av";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/design/ui";
import { color, space } from "@/design/tokens";
import { KeepAwake } from "@/scan/KeepAwake";
import { useAppStore } from "@/store/appStore";

const SOUND_FILES: Record<string, number> = {
  bird: require("../assets/sounds/bird.wav"),
  forest: require("../assets/sounds/forest.wav"),
  rain: require("../assets/sounds/rain.wav"),
  wave: require("../assets/sounds/wave.wav"),
  om: require("../assets/sounds/om.wav"),
  flute: require("../assets/sounds/flute.wav"),
  ney: require("../assets/sounds/ney.wav"),
  piano: require("../assets/sounds/piano.wav"),
  harmonica: require("../assets/sounds/harmonica.wav"),
  calm: require("../assets/sounds/calm.wav"),
};

const PHASES = [
  { name: "Inhale", ms: 4000 },
  { name: "Hold", ms: 4000 },
  { name: "Exhale", ms: 4000 },
  { name: "Hold", ms: 4000 },
];

export default function BreatheScreen() {
  const soundName = useAppStore((s) => s.settings.breathSound);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [left, setLeft] = useState(60);
  const [duration, setDuration] = useState(60);
  const sound = useRef<Audio.Sound | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const phaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopAll() {
    setRunning(false);
    if (tick.current) clearInterval(tick.current);
    if (phaseTimer.current) clearTimeout(phaseTimer.current);
    tick.current = null;
    phaseTimer.current = null;
    void sound.current?.stopAsync();
    void sound.current?.unloadAsync();
    sound.current = null;
  }

  function schedulePhase(index: number) {
    setPhase(index);
    phaseTimer.current = setTimeout(() => schedulePhase((index + 1) % PHASES.length), PHASES[index].ms);
  }

  async function start() {
    stopAll();
    setLeft(duration);
    setRunning(true);
    schedulePhase(0);
    const ends = Date.now() + duration * 1000;
    tick.current = setInterval(() => {
      const remain = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
      setLeft(remain);
      if (remain <= 0) stopAll();
    }, 200);

    if (soundName !== "none" && SOUND_FILES[soundName]) {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: false });
      const created = await Audio.Sound.createAsync(SOUND_FILES[soundName], { isLooping: true, volume: 0.7 });
      sound.current = created.sound;
      await created.sound.playAsync();
    }
  }

  const scale = PHASES[phase].name === "Inhale" ? 1.15 : PHASES[phase].name === "Exhale" ? 0.75 : 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas, padding: space.px20 }}>
      <KeepAwake />
      <Text style={{ color: color.text.primary, fontSize: 28, fontWeight: "700" }}>Box breathing</Text>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
        {[60, 120, 180].map((d) => (
          <Pressable
            key={d}
            onPress={() => {
              stopAll();
              setDuration(d);
              setLeft(d);
            }}
            style={{ padding: 10, borderRadius: 10, backgroundColor: duration === d ? color.accent.pulse : color.bg.muted }}
          >
            <Text style={{ color: duration === d ? color.text.inverse : color.text.primary }}>{d}s</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: 220,
            height: 220,
            borderRadius: 110,
            backgroundColor: color.accent.glowSoft,
            borderWidth: 2,
            borderColor: color.accent.glow,
            transform: [{ scale: running ? scale : 1 }],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: color.text.primary, fontSize: 28, fontWeight: "700" }}>{running ? PHASES[phase].name : "Ready"}</Text>
          <Text style={{ color: color.text.secondary, marginTop: 8 }}>{left}s</Text>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <PrimaryButton label={running ? "Stop" : "Start"} onPress={() => (running ? stopAll() : void start())} />
        <PrimaryButton label="Close" tone="muted" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
