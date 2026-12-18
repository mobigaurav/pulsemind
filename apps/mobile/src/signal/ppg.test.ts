import { analyzePpg, fingerCovered, synthesizeFinger } from "./ppg";

describe("analyzePpg", () => {
  it("recovers a 72 BPM synthetic finger pulse", () => {
    const samples = synthesizeFinger(72, 16, 30);
    expect(fingerCovered(samples)).toBe(true);
    const result = analyzePpg(samples, "finger");
    expect(result.ok).toBe(true);
    expect(result.bpm).toBeGreaterThanOrEqual(68);
    expect(result.bpm).toBeLessThanOrEqual(76);
    expect(result.quality).toBeGreaterThan(0.4);
  });

  it("recovers a 90 BPM pulse", () => {
    const result = analyzePpg(synthesizeFinger(90, 16, 30), "finger");
    expect(result.ok).toBe(true);
    expect(result.bpm).toBeGreaterThanOrEqual(86);
    expect(result.bpm).toBeLessThanOrEqual(94);
  });

  it("rejects a recording that is too short", () => {
    const result = analyzePpg(synthesizeFinger(72, 3, 30), "finger");
    expect(result.ok).toBe(false);
  });

  it("rejects an uncovered finger", () => {
    const samples = synthesizeFinger(72, 16, 30).map((s) => ({ ...s, r: 40, g: 40, b: 40 }));
    const result = analyzePpg(samples, "finger");
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/fingertip/i);
  });

  it("uses the green channel for a face scan", () => {
    const samples = synthesizeFinger(66, 18, 30).map((s) => ({
      t: s.t,
      r: 90,
      g: 120 + (s.r - 180),
      b: 80,
    }));
    const result = analyzePpg(samples, "face");
    expect(result.ok).toBe(true);
    expect(result.bpm).toBeGreaterThanOrEqual(62);
    expect(result.bpm).toBeLessThanOrEqual(70);
  });
});
