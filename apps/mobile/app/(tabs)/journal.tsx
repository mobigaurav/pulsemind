import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Eyebrow, PrimaryButton, Title } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { CrisisNote } from "@/legal/CrisisNote";
import { LOW_MOODS, MOODS, type Mood } from "@/store/types";
import { useAppStore } from "@/store/appStore";

export default function JournalScreen() {
  const journal = useAppStore((s) => s.journal);
  const addJournal = useAppStore((s) => s.addJournal);
  const deleteJournal = useAppStore((s) => s.deleteJournal);
  const [mood, setMood] = useState<Mood | null>(null);
  const [text, setText] = useState("");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <ScrollView contentContainerStyle={{ padding: space.px20, gap: space.px16 }}>
        <Eyebrow>Journal</Eyebrow>
        <Title>How are you?</Title>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {MOODS.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMood(m)}
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: mood === m ? color.accent.pulseSoft : color.bg.surface,
                borderWidth: mood === m ? 2 : 0,
                borderColor: color.accent.pulse,
              }}
            >
              <Text style={{ fontSize: 26 }}>{m}</Text>
            </Pressable>
          ))}
        </View>
        {mood && LOW_MOODS.includes(mood) ? <CrisisNote /> : null}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write about your day…"
          placeholderTextColor={color.text.muted}
          multiline
          style={{
            minHeight: 120,
            color: color.text.primary,
            backgroundColor: color.bg.surface,
            borderRadius: radius.md,
            padding: space.px12,
            textAlignVertical: "top",
          }}
        />
        <PrimaryButton
          label="Save"
          disabled={!mood}
          onPress={() => {
            if (!mood) return;
            addJournal(mood, text);
            setMood(null);
            setText("");
          }}
        />
        {journal.map((e) => (
          <Card key={e.id}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 22 }}>{e.mood}</Text>
              <Pressable onPress={() => deleteJournal(e.id)}>
                <Text style={{ color: color.text.muted }}>Delete</Text>
              </Pressable>
            </View>
            <Body muted>{new Date(e.at).toLocaleString()}</Body>
            {e.text ? <Body>{e.text}</Body> : null}
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
