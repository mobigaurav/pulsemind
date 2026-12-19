import { computeMind } from "./mind";
import { estimateBreathing, synthesizeFinger } from "../signal/ppg";

const base = {
  baselineHr: 62,
  baselineHrv: 45,
  sleepHours: 7.5,
};

describe("computeMind", () => {
  it("reads a relaxed body and calm answers as low stress and anxiety", () => {
    const r = computeMind({ ...base, bpm: 60, rmssdMs: 50, breathsPerMin: 10, nervous: 0, worry: 0 });
    expect(r.stressLevel).toBe("Low");
    expect(r.anxietyLevel).toBe("Low");
    expect(r.calm).toBeGreaterThan(70);
    expect(r.suggestion.route).toBe("/focus");
  });

  it("weights anxiety toward the self-report", () => {
    const r = computeMind({ ...base, bpm: 62, rmssdMs: 45, breathsPerMin: 12, nervous: 3, worry: 3 });
    expect(r.anxiety).toBeGreaterThan(r.stress);
    expect(r.anxietyLevel === "Moderate" || r.anxietyLevel === "High").toBe(true);
    expect(r.suggestion.route).toBe("/breathe");
  });

  it("weights stress toward the body signals", () => {
    const r = computeMind({ ...base, bpm: 95, rmssdMs: 18, breathsPerMin: 22, nervous: 0, worry: 0 });
    expect(r.stress).toBeGreaterThan(r.anxiety);
    expect(r.stress).toBeGreaterThanOrEqual(50);
  });

  it("works without HRV or breathing", () => {
    const r = computeMind({ ...base, bpm: 70, rmssdMs: null, breathsPerMin: null, nervous: 1, worry: 1 });
    expect(r.stress).toBeGreaterThanOrEqual(0);
    expect(r.stress).toBeLessThanOrEqual(100);
  });

  it("ignores implausibly high camera HRV instead of calling it steady", () => {
    const r = computeMind({ ...base, bpm: 114, rmssdMs: 236, breathsPerMin: 19, nervous: 1, worry: 1 });
    expect(r.drivers.some((d) => d.includes("too noisy"))).toBe(true);
    expect(r.energy).toBeLessThan(100);
    expect(r.suggestion.route).toBe("/breathe");
  });
});

describe("estimateBreathing", () => {
  it("recovers a synthetic 12 breaths/min rhythm", () => {
    const samples = synthesizeFinger(72, 30, 30, 12);
    const rate = estimateBreathing(
      samples.map((s) => s.r),
      30,
      samples[samples.length - 1].t - samples[0].t,
    );
    expect(rate).not.toBeNull();
    expect(Math.abs((rate ?? 0) - 12)).toBeLessThanOrEqual(2);
  });

  it("returns null for short recordings", () => {
    const samples = synthesizeFinger(72, 10, 30, 12);
    expect(estimateBreathing(samples.map((s) => s.r), 30, 10_000)).toBeNull();
  });
});
