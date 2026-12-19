import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { color } from "@/design/tokens";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: color.bg.surface,
          borderTopColor: "rgba(255,255,255,0.06)",
        },
        tabBarActiveTintColor: color.accent.pulse,
        tabBarInactiveTintColor: color.text.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: ({ color: c, size }) => <Ionicons name="pulse" color={c} size={size} /> }} />
      <Tabs.Screen name="scan" options={{ title: "Scan", tabBarIcon: ({ color: c, size }) => <Ionicons name="scan" color={c} size={size} /> }} />
      <Tabs.Screen name="discover" options={{ title: "Discover", tabBarIcon: ({ color: c, size }) => <Ionicons name="newspaper" color={c} size={size} /> }} />
      <Tabs.Screen name="trends" options={{ title: "Trends", tabBarIcon: ({ color: c, size }) => <Ionicons name="stats-chart" color={c} size={size} /> }} />
      <Tabs.Screen name="you" options={{ title: "You", tabBarIcon: ({ color: c, size }) => <Ionicons name="person" color={c} size={size} /> }} />
    </Tabs>
  );
}
