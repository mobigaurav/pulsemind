export interface HealthSnapshot {
  heartRate: number | null;
  hrvMs: number | null;
  sleepHours: number | null;
  steps: number | null;
  spo2Percent: number | null;
  respiratoryRate: number | null;
}

export const emptySnapshot = (): HealthSnapshot => ({
  heartRate: null,
  hrvMs: null,
  sleepHours: null,
  steps: null,
  spo2Percent: null,
  respiratoryRate: null,
});
