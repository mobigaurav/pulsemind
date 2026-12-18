export type Mood = "😊" | "😐" | "😔" | "😡" | "😴" | "😇";

export const MOODS: Mood[] = ["😊", "😐", "😔", "😡", "😴", "😇"];
export const LOW_MOODS: Mood[] = ["😔", "😡"];

export interface JournalEntry {
  id: string;
  at: string;
  mood: Mood;
  text: string;
}

export interface ScanRecord {
  id: string;
  at: string;
  mode: "finger" | "face";
  bpm: number;
  rmssdMs: number | null;
  quality: number;
}

export interface DailyVitals {
  date: string;
  heartRate: number | null;
  hrvMs: number | null;
  sleepHours: number | null;
  steps: number | null;
  spo2Percent: number | null;
  respiratoryRate: number | null;
  stressScore: number | null;
}

export interface SettingsState {
  reminderEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  breathSound: string;
  healthConnected: boolean;
}

export const BREATH_SOUNDS = [
  "bird", "forest", "rain", "wave", "om", "flute", "ney", "piano", "harmonica", "calm", "none",
] as const;
export type BreathSound = (typeof BREATH_SOUNDS)[number];
