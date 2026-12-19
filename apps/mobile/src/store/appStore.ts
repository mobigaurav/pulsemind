import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { HealthDay, HealthSnapshot } from "@/health/types";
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
  snapshot: HealthSnapshot | null;
  snapshotAt: string | null;
  settings: SettingsState;
  setHydrated: () => void;
  completeOnboarding: () => void;
  acceptDisclaimer: () => void;
  addJournal: (mood: Mood, text: string) => void;
  deleteJournal: (id: string) => void;
  addScan: (scan: Omit<ScanRecord, "id" | "at">) => void;
  upsertToday: (partial: Partial<DailyVitals>) => void;
  applySnapshot: (snap: HealthSnapshot) => void;
  mergeHistory: (history: HealthDay[]) => void;
  setSettings: (partial: Partial<SettingsState>) => void;
  resetAll: () => void;
}

export const todayKey = () => {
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

function blankDay(date: string): DailyVitals {
  return {
    date,
    heartRate: null,
    restingHeartRate: null,
    hrvMs: null,
    sleepHours: null,
    steps: null,
    activeEnergyKcal: null,
    exerciseMinutes: null,
    distanceKm: null,
    spo2Percent: null,
    respiratoryRate: null,
    stressScore: null,
    anxietyScore: null,
    mindStress: null,
  };
}

/** Older persisted days predate some fields; fill them so readers never see undefined. */
function normalize(day: Partial<DailyVitals> & { date: string }): DailyVitals {
  const out = blankDay(day.date);
  for (const [k, v] of Object.entries(day)) {
    if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

function recompute(days: DailyVitals[]): DailyVitals[] {
  const sorted = [...days].map(normalize).sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((day, i) => {
    const history = sorted.slice(Math.max(0, i - 14), i);
    const baseline = buildBaseline(
      history.map((h) => ({ hrvMs: h.hrvMs, restingHr: h.restingHeartRate ?? h.heartRate })),
    );
    const stress = computeStress({
      hrvMs: day.hrvMs,
      heartRate: day.restingHeartRate ?? day.heartRate,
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
      snapshot: null,
      snapshotAt: null,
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
        const scans = [record, ...get().scans].slice(0, 120);
        set({ scans });
        get().upsertToday({
          heartRate: record.bpm,
          ...(record.rmssdMs != null ? { hrvMs: record.rmssdMs } : {}),
          ...(record.mind
            ? {
                anxietyScore: record.mind.anxiety,
                mindStress: record.mind.stress,
                ...(record.mind.breathsPerMin != null ? { respiratoryRate: record.mind.breathsPerMin } : {}),
              }
            : {}),
        });
      },
      upsertToday: (partial) => {
        const key = todayKey();
        const existing = get().days.find((d) => d.date === key);
        const next: DailyVitals = { ...normalize(existing ?? { date: key }), ...partial, date: key };
        const days = recompute([...get().days.filter((d) => d.date !== key), next]);
        set({ days });
      },
      applySnapshot: (snap) => {
        const partial: Partial<DailyVitals> = {};
        const keys = [
          "heartRate",
          "restingHeartRate",
          "hrvMs",
          "sleepHours",
          "steps",
          "activeEnergyKcal",
          "exerciseMinutes",
          "distanceKm",
          "spo2Percent",
          "respiratoryRate",
        ] as const;
        for (const k of keys) {
          if (snap[k] != null) partial[k] = snap[k];
        }
        set({ snapshot: snap, snapshotAt: new Date().toISOString() });
        get().upsertToday(partial);
      },
      mergeHistory: (history) => {
        if (!history.length) return;
        const byDate = new Map(get().days.map((d) => [d.date, normalize(d)]));
        const today = todayKey();
        for (const h of history) {
          const cur = byDate.get(h.date) ?? blankDay(h.date);
          const merged = { ...cur };
          for (const [k, v] of Object.entries(h)) {
            if (k === "date" || v == null) continue;
            // Today's live snapshot and scans win over the history roll-up.
            if (h.date === today && (merged as unknown as Record<string, unknown>)[k] != null) continue;
            (merged as unknown as Record<string, unknown>)[k] = v;
          }
          byDate.set(h.date, merged);
        }
        const days = recompute([...byDate.values()]).slice(-120);
        set({ days });
      },
      setSettings: (partial) => set({ settings: { ...get().settings, ...partial } }),
      resetAll: () =>
        set({
          journal: [],
          scans: [],
          days: [],
          snapshot: null,
          snapshotAt: null,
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
        snapshot: s.snapshot,
        snapshotAt: s.snapshotAt,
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
  const d = days.find((x) => x.date === key);
  return d ? normalize(d) : null;
}

export function lastNDays(days: DailyVitals[], n: number): DailyVitals[] {
  return [...days].map(normalize).sort((a, b) => a.date.localeCompare(b.date)).slice(-n);
}

/** Exactly n calendar days ending today, with blanks for days we have no data for. */
export function calendarDays(days: DailyVitals[], n: number): DailyVitals[] {
  const byDate = new Map(days.map((d) => [d.date, normalize(d)]));
  const out: DailyVitals[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push(byDate.get(key) ?? blankDay(key));
  }
  return out;
}

export type { BreathSound };
