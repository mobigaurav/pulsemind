import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { buildBaseline, computeStress } from "@/score/engine";
import type {
  BreathSound,
  DailyVitals,
  JournalEntry,
  Mood,
  ScanRecord,
  SettingsState,
} from "./types";

interface AppState {
  hydrated: boolean;
  onboardingDone: boolean;
  disclaimerAccepted: boolean;
  journal: JournalEntry[];
  scans: ScanRecord[];
  days: DailyVitals[];
  settings: SettingsState;
  setHydrated: () => void;
  completeOnboarding: () => void;
  acceptDisclaimer: () => void;
  addJournal: (mood: Mood, text: string) => void;
  deleteJournal: (id: string) => void;
  addScan: (scan: Omit<ScanRecord, "id" | "at">) => void;
  upsertToday: (partial: Partial<DailyVitals>) => void;
  setSettings: (partial: Partial<SettingsState>) => void;
  resetAll: () => void;
}

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const defaultSettings: SettingsState = {
  reminderEnabled: false,
  reminderHour: 21,
  reminderMinute: 0,
  breathSound: "bird",
  healthConnected: false,
};

function recompute(days: DailyVitals[]): DailyVitals[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((day, i) => {
    const history = sorted.slice(Math.max(0, i - 14), i);
    const baseline = buildBaseline(history.map((h) => ({ hrvMs: h.hrvMs, restingHr: h.heartRate })));
    const stress = computeStress({
      hrvMs: day.hrvMs,
      heartRate: day.heartRate,
      sleepHours: day.sleepHours,
      respiratoryRate: day.respiratoryRate,
      spo2Percent: day.spo2Percent,
      baseline,
    });
    return { ...day, stressScore: stress.score };
  });
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      onboardingDone: false,
      disclaimerAccepted: false,
      journal: [],
      scans: [],
      days: [],
      settings: defaultSettings,
      setHydrated: () => set({ hydrated: true }),
      completeOnboarding: () => set({ onboardingDone: true }),
      acceptDisclaimer: () => set({ disclaimerAccepted: true }),
      addJournal: (mood, text) =>
        set({
          journal: [
            { id: `j${Date.now()}`, at: new Date().toISOString(), mood, text: text.trim() },
            ...get().journal,
          ],
        }),
      deleteJournal: (id) => set({ journal: get().journal.filter((e) => e.id !== id) }),
      addScan: (scan) => {
        const record: ScanRecord = { ...scan, id: `s${Date.now()}`, at: new Date().toISOString() };
        const scans = [record, ...get().scans].slice(0, 60);
        set({ scans });
        get().upsertToday({
          heartRate: record.bpm,
          hrvMs: record.rmssdMs,
        });
      },
      upsertToday: (partial) => {
        const key = todayKey();
        const existing = get().days.find((d) => d.date === key);
        const next: DailyVitals = {
          date: key,
          heartRate: existing?.heartRate ?? null,
          hrvMs: existing?.hrvMs ?? null,
          sleepHours: existing?.sleepHours ?? null,
          steps: existing?.steps ?? null,
          spo2Percent: existing?.spo2Percent ?? null,
          respiratoryRate: existing?.respiratoryRate ?? null,
          stressScore: existing?.stressScore ?? null,
          ...partial,
        };
        const days = recompute([...get().days.filter((d) => d.date !== key), next]);
        set({ days });
      },
      setSettings: (partial) => set({ settings: { ...get().settings, ...partial } }),
      resetAll: () =>
        set({
          journal: [],
          scans: [],
          days: [],
          settings: defaultSettings,
        }),
    }),
    {
      name: "pulsemind.v3",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        onboardingDone: s.onboardingDone,
        disclaimerAccepted: s.disclaimerAccepted,
        journal: s.journal,
        scans: s.scans,
        days: s.days,
        settings: s.settings,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);

export function todayVitals(days: DailyVitals[]): DailyVitals | null {
  const key = todayKey();
  return days.find((d) => d.date === key) ?? null;
}

export function lastNDays(days: DailyVitals[], n: number): DailyVitals[] {
  return [...days].sort((a, b) => a.date.localeCompare(b.date)).slice(-n);
}

export type { BreathSound };
