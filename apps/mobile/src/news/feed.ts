import AsyncStorage from "@react-native-async-storage/async-storage";

export type Topic = "Mind" | "Sleep" | "Heart" | "Fitness" | "Nutrition" | "Health news";

export const TOPICS: Topic[] = ["Mind", "Sleep", "Heart", "Fitness", "Nutrition", "Health news"];

export interface Article {
  id: string;
  title: string;
  summary: string;
  link: string;
  source: string;
  topic: Topic;
  publishedAt: string | null;
  image: string | null;
}

const SOURCES: { url: string; source: string; topic: Topic }[] = [
  { url: "https://www.sciencedaily.com/rss/mind_brain/stress.xml", source: "ScienceDaily", topic: "Mind" },
  { url: "https://www.sciencedaily.com/rss/mind_brain/anxiety.xml", source: "ScienceDaily", topic: "Mind" },
  { url: "https://www.sciencedaily.com/rss/health_medicine/sleep_disorders.xml", source: "ScienceDaily", topic: "Sleep" },
  { url: "https://www.sciencedaily.com/rss/health_medicine/heart_disease.xml", source: "ScienceDaily", topic: "Heart" },
  { url: "https://www.sciencedaily.com/rss/health_medicine/fitness.xml", source: "ScienceDaily", topic: "Fitness" },
  { url: "https://www.sciencedaily.com/rss/health_medicine/nutrition.xml", source: "ScienceDaily", topic: "Nutrition" },
  { url: "https://feeds.npr.org/1128/rss.xml", source: "NPR Health", topic: "Health news" },
];

const CACHE_KEY = "pulsemind.feed.v1";
const TTL_MS = 2 * 60 * 60 * 1000;
const PER_SOURCE = 15;

interface Cache {
  at: number;
  articles: Article[];
}

export async function loadCachedFeed(): Promise<Article[]> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Cache).articles : [];
  } catch {
    return [];
  }
}

export async function fetchFeed(force = false): Promise<Article[]> {
  if (!force) {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        const cache = JSON.parse(raw) as Cache;
        if (Date.now() - cache.at < TTL_MS && cache.articles.length) return cache.articles;
      }
    } catch {
      /* refetch */
    }
  }

  const results = await Promise.allSettled(SOURCES.map((s) => fetchSource(s)));
  const seen = new Set<string>();
  const articles: Article[] = [];
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const a of r.value) {
      if (seen.has(a.link)) continue;
      seen.add(a.link);
      articles.push(a);
    }
  }
  articles.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

  if (articles.length) {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), articles } satisfies Cache)).catch(() => {});
    return articles;
  }
  return loadCachedFeed();
}

async function fetchSource(src: (typeof SOURCES)[number]): Promise<Article[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(src.url, { signal: controller.signal, headers: { Accept: "application/rss+xml, application/xml, text/xml" } });
    if (!res.ok) return [];
    return parseRss(await res.text(), src.source, src.topic).slice(0, PER_SOURCE);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function parseRss(xml: string, source: string, topic: Topic): Article[] {
  const out: Article[] = [];
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) ?? [];
  for (const item of items) {
    const title = clean(tag(item, "title"));
    const link = clean(tag(item, "link")) || clean(tag(item, "guid"));
    if (!title || !/^https?:\/\//.test(link)) continue;
    const content = tag(item, "content:encoded");
    const description = tag(item, "description");
    const date = clean(tag(item, "pubDate"));
    const parsed = date ? new Date(date) : null;
    out.push({
      id: link,
      title,
      summary: truncate(clean(description || content), 220),
      link,
      source,
      topic,
      publishedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
      image: findImage(item, content),
    });
  }
  return out;
}

function tag(xml: string, name: string): string {
  const re = new RegExp(`<${name.replace(":", "\\:")}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name.replace(":", "\\:")}>`, "i");
  return xml.match(re)?.[1] ?? "";
}

function findImage(item: string, content: string): string | null {
  const media = item.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url=["']([^"']+)["']/i)?.[1];
  if (media) return decode(media);
  const img = decode(stripCdata(content)).match(/<img[^>]*src=["']([^"']+)["']/i)?.[1];
  return img ? decode(img) : null;
}

function stripCdata(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

function decode(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");
}

function clean(s: string): string {
  return decode(decode(stripCdata(s)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const TIPS: { title: string; body: string }[] = [
  { title: "Exhale longer than you inhale", body: "Breathing in for 4 and out for 6–8 nudges your nervous system toward rest within a couple of minutes." },
  { title: "Morning light anchors sleep", body: "10 minutes of outdoor light soon after waking helps set your body clock and makes it easier to fall asleep at night." },
  { title: "Walk after meals", body: "A 10-minute walk after eating smooths blood sugar spikes and is an easy way to add steps." },
  { title: "Caffeine has a long tail", body: "Half of a 3 pm coffee can still be in your system at 9 pm. Try a cut-off 8 hours before bed." },
  { title: "Name the feeling", body: "Putting a feeling into words — 'I feel anxious about this meeting' — can reduce its intensity." },
  { title: "HRV is personal", body: "Compare HRV only with your own baseline. A steady or rising trend matters more than any single number." },
  { title: "Hydration affects focus", body: "Even mild dehydration can lower attention and mood. Keep water within reach while you work." },
  { title: "Move every hour", body: "Standing up and moving for a minute or two each hour helps circulation and breaks up long sitting." },
  { title: "Keep a wind-down routine", body: "A consistent 20-minute routine before bed — dim lights, no email — signals your brain it is time to sleep." },
  { title: "Zone 2 builds your engine", body: "Easy cardio where you can still talk improves resting heart rate and VO₂ max over weeks." },
  { title: "Worry window", body: "If worries loop, schedule 15 minutes to write them down. Outside that window, tell yourself 'later'." },
  { title: "Protein at breakfast", body: "A protein-rich breakfast keeps energy steadier and can reduce cravings later in the day." },
  { title: "Social connection is health", body: "A short call or walk with a friend lowers stress hormones and supports long-term wellbeing." },
  { title: "Cool, dark, quiet", body: "A bedroom around 18–20 °C, dark and quiet, supports deeper sleep." },
];

export function dailyTip(date = new Date()): { title: string; body: string } {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return TIPS[day % TIPS.length];
}
