import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

import { Chip, Eyebrow, Title } from "@/design/ui";
import { color, radius, space } from "@/design/tokens";
import { TOPICS, dailyTip, fetchFeed, loadCachedFeed, timeAgo, type Article, type Topic } from "@/news/feed";
import { useAppStore } from "@/store/appStore";
import { MOOD_LABEL } from "@/store/types";

const TOPIC_STYLE: Record<Topic, { icon: keyof typeof Ionicons.glyphMap; colors: [string, string]; tint: string }> = {
  Mind: { icon: "sparkles", colors: ["#2A1E5C", "#120E2B"], tint: color.accent.calm },
  Sleep: { icon: "moon", colors: ["#13285C", "#0A1430"], tint: color.status.info },
  Heart: { icon: "heart", colors: ["#5C1424", "#2A0A12"], tint: color.accent.pulse },
  Fitness: { icon: "barbell", colors: ["#2E4A0E", "#142306"], tint: "#B4FF39" },
  Nutrition: { icon: "nutrition", colors: ["#5C3A0E", "#2A1A06"], tint: "#FFB86B" },
  "Health news": { icon: "newspaper", colors: ["#0E4A4C", "#062224"], tint: color.accent.glow },
};

type Filter = "For you" | Topic;

export default function DiscoverScreen() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [filter, setFilter] = useState<Filter>("For you");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const journal = useAppStore((s) => s.journal);
  const tip = dailyTip();

  const load = useCallback(async (force: boolean) => {
    try {
      const list = await fetchFeed(force);
      setArticles(list);
      setFailed(!list.length);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCachedFeed().then((cached) => {
      if (cached.length) {
        setArticles(cached);
        setLoading(false);
      }
    });
    void load(false);
  }, [load]);

  const list = useMemo(() => {
    if (filter !== "For you") return articles.filter((a) => a.topic === filter);
    // Interleave topics so the default view is varied rather than one source.
    const buckets = TOPICS.map((t) => articles.filter((a) => a.topic === t));
    const mixed: Article[] = [];
    for (let i = 0; mixed.length < articles.length && i < 40; i++) {
      for (const b of buckets) if (b[i]) mixed.push(b[i]);
    }
    return mixed;
  }, [articles, filter]);

  const featured = list.find((a) => a.image) ?? list[0];
  const rest = list.filter((a) => a !== featured);
  const lastEntry = journal[0];

  const header = (
    <View style={{ gap: space.px16, paddingBottom: space.px8 }}>
      <Eyebrow>Discover</Eyebrow>
      <Title>Today in health</Title>

      <LinearGradient colors={["#123A3C", "#0B1A22"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xl, padding: space.px20, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="bulb" size={16} color={color.accent.glow} />
          <Text style={{ color: color.accent.glow, fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>TIP OF THE DAY</Text>
        </View>
        <Text style={{ color: color.text.primary, fontSize: 20, fontWeight: "800" }}>{tip.title}</Text>
        <Text style={{ color: color.text.secondary, lineHeight: 21 }}>{tip.body}</Text>
      </LinearGradient>

      <Pressable onPress={() => router.push("/journal")}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: space.px16, borderRadius: radius.lg, backgroundColor: color.bg.surface }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,184,107,0.16)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="create-outline" size={22} color="#FFB86B" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 16 }}>Reflect</Text>
            <Text style={{ color: color.text.secondary, marginTop: 2 }} numberOfLines={1}>
              {lastEntry ? `Last: ${lastEntry.mood} ${MOOD_LABEL[lastEntry.mood]} · ${timeAgo(lastEntry.at)}` : "Log your mood and a few lines about your day"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={color.text.muted} />
        </View>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(["For you", ...TOPICS] as Filter[]).map((t) => (
          <Chip key={t} label={t} active={filter === t} onPress={() => setFilter(t)} />
        ))}
      </ScrollView>

      {loading && !articles.length ? <ActivityIndicator color={color.accent.pulse} style={{ marginTop: 24 }} /> : null}
      {failed && !articles.length && !loading ? (
        <View style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}>
          <Ionicons name="cloud-offline-outline" size={32} color={color.text.muted} />
          <Text style={{ color: color.text.secondary }}>Couldn&apos;t load health news. Pull to retry.</Text>
        </View>
      ) : null}
      {featured ? <FeaturedCard article={featured} /> : null}
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: color.bg.canvas }}>
      <FlatList
        data={rest}
        keyExtractor={(a) => a.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => <ArticleRow article={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        contentContainerStyle={{ padding: space.px20, paddingBottom: 40 }}
        ListFooterComponent={
          articles.length ? (
            <Text style={{ color: color.text.muted, fontSize: 11, textAlign: "center", marginTop: 20 }}>
              Headlines from ScienceDaily and NPR. Research news is not medical advice.
            </Text>
          ) : null
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load(true);
            }}
            tintColor={color.accent.pulse}
          />
        }
      />
    </SafeAreaView>
  );
}

function open(article: Article) {
  void WebBrowser.openBrowserAsync(article.link, {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    controlsColor: color.accent.pulse,
    toolbarColor: color.bg.canvas,
  });
}

function Thumb({ article, size }: { article: Article; size: number | "100%" }) {
  const style = TOPIC_STYLE[article.topic];
  const dims = size === "100%" ? { width: "100%" as const, height: 180 } : { width: size, height: size };
  if (article.image) {
    return <Image source={{ uri: article.image }} style={{ ...dims, borderRadius: radius.md, backgroundColor: color.bg.muted }} resizeMode="cover" />;
  }
  return (
    <LinearGradient colors={style.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ ...dims, borderRadius: radius.md, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={style.icon} size={size === "100%" ? 48 : 28} color={style.tint} />
    </LinearGradient>
  );
}

function Meta({ article }: { article: Article }) {
  const style = TOPIC_STYLE[article.topic];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Text style={{ color: style.tint, fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 }}>{article.topic}</Text>
      <Text style={{ color: color.text.muted, fontSize: 11 }}>
        · {article.source}
        {article.publishedAt ? ` · ${timeAgo(article.publishedAt)}` : ""}
      </Text>
    </View>
  );
}

function FeaturedCard({ article }: { article: Article }) {
  return (
    <Pressable onPress={() => open(article)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <View style={{ borderRadius: radius.lg, backgroundColor: color.bg.surface, overflow: "hidden" }}>
        <Thumb article={article} size="100%" />
        <View style={{ padding: space.px16, gap: 8 }}>
          <Meta article={article} />
          <Text style={{ color: color.text.primary, fontSize: 19, fontWeight: "800", lineHeight: 25 }}>{article.title}</Text>
          {article.summary ? (
            <Text style={{ color: color.text.secondary, lineHeight: 20 }} numberOfLines={3}>
              {article.summary}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function ArticleRow({ article }: { article: Article }) {
  return (
    <Pressable onPress={() => open(article)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: "row", gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: color.bg.surface }}>
        <Thumb article={article} size={84} />
        <View style={{ flex: 1, gap: 6 }}>
          <Meta article={article} />
          <Text style={{ color: color.text.primary, fontWeight: "700", fontSize: 15, lineHeight: 20 }} numberOfLines={3}>
            {article.title}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
