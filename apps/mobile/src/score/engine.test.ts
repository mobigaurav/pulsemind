import { buildBaseline, computeStress } from "./engine";

describe("computeStress", () => {
  const baseline = buildBaseline([
    { hrvMs: 50, restingHr: 60 },
    { hrvMs: 52, restingHr: 61 },
    { hrvMs: 48, restingHr: 59 },
    { hrvMs: 51, restingHr: 60 },
  ]);

  it("scores lower when HRV is above baseline and HR is at rest", () => {
    const calm = computeStress({
      hrvMs: 70,
      heartRate: 58,
      sleepHours: 8,
      respiratoryRate: 13,
      spo2Percent: 98,
      baseline,
    });
    const strained = computeStress({
      hrvMs: 28,
      heartRate: 82,
      sleepHours: 5,
      respiratoryRate: 18,
      spo2Percent: 97,
      baseline,
    });
    expect(calm.score).not.toBeNull();
    expect(strained.score).not.toBeNull();
    expect(calm.score!).toBeLessThan(strained.score!);
    expect(calm.calibrating).toBe(false);
  });

  it("does not apply a phantom SpO2 penalty when SpO2 is a 0-1 fraction of 98%", () => {
    const asPercent = computeStress({
      hrvMs: 50,
      heartRate: 60,
      sleepHours: 7.5,
      respiratoryRate: 14,
      spo2Percent: 98,
      baseline,
    });
    const asFraction = computeStress({
      hrvMs: 50,
      heartRate: 60,
      sleepHours: 7.5,
      respiratoryRate: 14,
      spo2Percent: 0.98,
      baseline,
    });
    expect(asPercent.score).toBe(asFraction.score);
  });

  it("returns null when no vitals are present", () => {
    const result = computeStress({
      hrvMs: null,
      heartRate: null,
      sleepHours: null,
      respiratoryRate: null,
      spo2Percent: null,
      baseline,
    });
    expect(result.score).toBeNull();
  });

  it("marks the first days as calibrating", () => {
    const early = buildBaseline([{ hrvMs: 40, restingHr: 64 }]);
    const result = computeStress({
      hrvMs: 40,
      heartRate: 64,
      sleepHours: 7,
      respiratoryRate: null,
      spo2Percent: null,
      baseline: early,
    });
    expect(result.calibrating).toBe(true);
    expect(result.label).toBe("Calibrating");
  });
});
