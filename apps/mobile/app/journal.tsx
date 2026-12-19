import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card, PrimaryButton, SectionHeader } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { CrisisNote } from "@/legal/CrisisNote";
import { LOW_MOODS, MOOD_LABEL, MOODS, type Mood } from "@/store/types";
import { useAppStore } from "@/store/appStore";

const PROMPTS = [
  "What took most of your energy today?",
  "One thing that went better than expected…",
  "What would make tomorrow 1% easier?",
  "Something you're grateful for right now…",
  "What's on your mind that you haven't said out loud?",
];

export default function JournalScreen() {
  const journal = useAppStore((s) => s.journal);
  const addJournal = useAppStore((s) => s.addJournal);
  const deleteJournal = useAppStore((s) => s.deleteJournal);
  const [mood, setMood] = useState<Mood | null>(null);
  const [text, setText] = useState("");
  const [prompt, setPrompt] = useState(() => PROMPTS[new Date().getDate() % PROMPTS.length]);

  const streak = useMemo(() => {
    const dates = new Set(journal.map((e) => e.at.slice(0, 10)));
    let n = 0;
    const d = new Date();
    while (dates.has(d.toISOString().slice(0, 10))) {
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }, [journal]);

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Reflect",
          headerStyle: { backgroundColor: color.bg.canvas },
          headerTintColor: color.text.primary,
        }}
      />
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Stat icon="flame" tint="#FF8A5C" value={`${streak}`} label="day streak" />
          <Stat icon="book" tint={color.accent.glow} value={`${journal.length}`} label="entries" />
        </View>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: color.text.primary, fontSize: 18, fontWeight: "700" }}>How are you feeling?</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {MOODS.map((m) => {
              const active = mood === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMood(m)}
                  style={{
                    width: "31%",
                    alignItems: "center",
                    paddingVertical: 10,
                    borderRadius: radius.md,
                    backgroundColor: active ? color.accent.pulseSoft : color.bg.muted,
                    borderWidth: 1.5,
                    borderColor: active ? color.accent.pulse : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 28 }}>{m}</Text>
                  <Text style={{ color: active ? color.text.primary : color.text.secondary, fontSize: 12, fontWeight: "600", marginTop: 2 }}>
                    {MOOD_LABEL[m]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {mood && LOW_MOODS.includes(mood) ? <CrisisNote /> : null}

          <Pressable onPress={() => setPrompt(PROMPTS[(PROMPTS.indexOf(prompt) + 1) % PROMPTS.length])} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Ionicons name="bulb-outline" size={16} color={color.status.watch} />
            <Text style={{ color: color.text.secondary, flex: 1, fontStyle: "italic" }}>{prompt}</Text>
            <Ionicons name="shuffle" size={16} color={color.text.muted} />
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Write a few lines…"
            placeholderTextColor={color.text.muted}
            multiline
            style={{
              minHeight: 110,
              color: color.text.primary,
              backgroundColor: color.bg.muted,
              borderRadius: radius.md,
              padding: space.px12,
              textAlignVertical: "top",
              fontSize: 15,
            }}
          />
          <PrimaryButton
            label="Save entry"
            disabled={!mood}
            onPress={() => {
              if (!mood) return;
              addJournal(mood, text);
              setMood(null);
              setText("");
            }}
          />
        </Card>

        {journal.length ? <SectionHeader title="Past entries" /> : null}
        {journal.map((e) => (
          <Card key={e.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={{ fontSize: 24 }}>{e.mood}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: color.text.primary, fontWeight: "700" }}>{MOOD_LABEL[e.mood]}</Text>
                <Text style={{ color: color.text.muted, fontSize: 12 }}>
                  {new Date(e.at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </Text>
              </View>
              <Pressable
                hitSlop={10}
                onPress={() =>
                  Alert.alert("Delete entry?", undefined, [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: () => deleteJournal(e.id) },
                  ])
                }
              >
                <Ionicons name="trash-outline" size={18} color={color.text.muted} />
              </Pressable>
            </View>
            {e.text ? <Text style={{ color: color.text.secondary, lineHeight: 21 }}>{e.text}</Text> : null}
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ icon, tint, value, label }: { icon: keyof typeof Ionicons.glyphMap; tint: string; value: string; label: string }) {
  return (
    <Card style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Ionicons name={icon} size={22} color={tint} />
      <View>
        <Text style={{ color: color.text.primary, fontWeight: "800", fontSize: 20 }}>{value}</Text>
        <Text style={{ color: color.text.muted, fontSize: 12 }}>{label}</Text>
      </View>
    </Card>
  );
}
