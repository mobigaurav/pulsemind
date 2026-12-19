export type Mood = "😊" | "😐" | "😔" | "😡" | "😴" | "😇";

export const MOODS: Mood[] = ["😊", "😐", "😔", "😡", "😴", "😇"];
export const LOW_MOODS: Mood[] = ["😔", "😡"];

export const MOOD_LABEL: Record<Mood, string> = {
  "😊": "Good",
  "😐": "Okay",
  "😔": "Low",
  "😡": "Frustrated",
  "😴": "Tired",
  "😇": "Grateful",
};

export interface JournalEntry {
  id: string;
  at: string;
  mood: Mood;
  text: string;
}

export interface MindReading {
  stress: number;
  anxiety: number;
  calm: number;
  energy: number;
  breathsPerMin: number | null;
  /** Sum of the two self-report answers, 0–6. */
  selfReport: number;
}

export interface ScanRecord {
  id: string;
  at: string;
  mode: "finger" | "face";
  bpm: number;
  rmssdMs: number | null;
  quality: number;
  mind?: MindReading;
}

export interface DailyVitals {
  date: string;
  heartRate: number | null;
  restingHeartRate: number | null;
  hrvMs: number | null;
  sleepHours: number | null;
  steps: number | null;
  activeEnergyKcal: number | null;
  exerciseMinutes: number | null;
  distanceKm: number | null;
  spo2Percent: number | null;
  respiratoryRate: number | null;
  stressScore: number | null;
  /** Latest face mind check of the day. */
  anxietyScore: number | null;
  mindStress: number | null;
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
