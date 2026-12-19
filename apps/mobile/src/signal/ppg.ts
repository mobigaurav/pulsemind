/**
 * Pulse (PPG / rPPG) analysis. Pure TypeScript, no I/O.
 *
 * Input is a time series of mean RGB samples from the camera.
 * Finger scans use the red channel (torch through tissue).
 * Face scans use the green channel (strongest rPPG component).
 */

export type RgbSample = { t: number; r: number; g: number; b: number };
export type ScanMode = "finger" | "face";

export interface PpgResult {
  ok: boolean;
  reason?: string;
  bpm: number | null;
  rmssdMs: number | null;
  quality: number;
  ibiMs: number[];
  waveform: number[];
  durationMs: number;
  /** Breathing rate from the slow baseline wander of the signal; null when unclear. */
  breathsPerMin?: number | null;
  /** 0–1, how still the subject stayed (face) or 1 for a covered fingertip. */
  stillness?: number;
}

const MIN_BPM = 42;
const MAX_BPM = 180;

export function channelFor(mode: ScanMode, sample: RgbSample): number {
  return mode === "finger" ? sample.r : sample.g;
}

export function fingerCovered(samples: RgbSample[]): boolean {
  if (samples.length < 8) return false;
  const tail = samples.slice(-12);
  const r = mean(tail.map((s) => s.r));
  const g = mean(tail.map((s) => s.g));
  const b = mean(tail.map((s) => s.b));
  // Torch through a finger: red dominates, overall brightness is high.
  return r > 80 && r > g * 1.15 && r > b * 1.15;
}

export function analyzePpg(samples: RgbSample[], mode: ScanMode): PpgResult {
  const empty: PpgResult = {
    ok: false,
    bpm: null,
    rmssdMs: null,
    quality: 0,
    ibiMs: [],
    waveform: [],
    durationMs: 0,
  };
  if (samples.length < 40) {
    return { ...empty, reason: "Need a longer recording." };
  }

  const durationMs = samples[samples.length - 1].t - samples[0].t;
  if (durationMs < 8000) {
    return { ...empty, durationMs, reason: "Hold still for at least 8 seconds." };
  }

  if (mode === "finger" && !fingerCovered(samples)) {
    return { ...empty, durationMs, reason: "Cover the camera and flash fully with your fingertip." };
  }

  const raw = samples.map((s) => channelFor(mode, s));
  const times = samples.map((s) => s.t);
  const fs = estimateFs(times);
  if (fs < 12) {
    return { ...empty, durationMs, reason: "Camera frame rate was too low. Try again." };
  }

  const detrended = detrend(raw, Math.max(3, Math.round(fs * 0.8)));
  const smooth = movingAverage(detrended, 3);
  const waveform = smooth.slice(-Math.round(fs * 4));

  const minDist = Math.max(2, Math.round((fs * 60) / MAX_BPM));
  const peaks = findPeaks(smooth, minDist);
  if (peaks.length < 4) {
    return { ...empty, durationMs, waveform, reason: "Could not find a steady pulse. Hold still and try again." };
  }

  const ibiMs: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    const dt = times[peaks[i]] - times[peaks[i - 1]];
    const bpm = 60000 / dt;
    if (bpm >= MIN_BPM && bpm <= MAX_BPM) ibiMs.push(dt);
  }
  if (ibiMs.length < 3) {
    return { ...empty, durationMs, waveform, reason: "Pulse intervals were too irregular. Try again." };
  }

  const meanIbi = mean(ibiMs);
  const bpm = Math.round(60000 / meanIbi);
  const rawRmssd = ibiMs.length >= 4 ? round1(rmssd(ibiMs)) : null;
  // Camera RMSSD above ~150 ms is motion/lighting noise, not real variability.
  const rmssdMs = rawRmssd != null && rawRmssd <= 150 ? rawRmssd : null;
  const cv = stdev(ibiMs) / meanIbi;
  const coverage = mode === "finger" ? 1 : faceMotionScore(samples);
  const quality = clamp01(0.55 * (1 - clamp01(cv / 0.18)) + 0.45 * coverage);
  const breathsPerMin = estimateBreathing(raw, fs, durationMs);

  if (quality < 0.35) {
    return {
      ok: false,
      reason:
        mode === "face"
          ? "Signal quality was low. Face a window or soft light, keep your head still, and retry."
          : "Signal quality was low. Rest your hand, dim harsh light, and retry.",
      bpm,
      rmssdMs,
      quality: round2(quality),
      ibiMs,
      waveform,
      durationMs,
      breathsPerMin,
      stillness: round2(coverage),
    };
  }

  return {
    ok: true,
    bpm,
    rmssdMs,
    quality: round2(quality),
    ibiMs,
    waveform,
    durationMs,
    breathsPerMin,
    stillness: round2(coverage),
  };
}

/**
 * Breathing modulates the PPG baseline (and blood volume) at 0.1–0.5 Hz.
 * Low-pass out the pulse, remove the slow drift, then time the remaining peaks.
 */
export function estimateBreathing(raw: number[], fs: number, durationMs: number): number | null {
  if (durationMs < 15000 || fs <= 0) return null;
  const low = movingAverage(raw, Math.max(2, Math.round(fs * 1.2)));
  const wander = detrend(low, Math.max(4, Math.round(fs * 10)));
  const seg = wander.slice(Math.round(fs * 3));
  if (seg.length < fs * 10) return null;
  const minDist = Math.max(2, Math.round(fs * 2));
  const peaks = findPeaks(seg, minDist);
  if (peaks.length < 3) return null;
  const gaps: number[] = [];
  for (let i = 1; i < peaks.length; i++) gaps.push((peaks[i] - peaks[i - 1]) / fs);
  const rate = 60 / median(gaps);
  if (!Number.isFinite(rate) || rate < 6 || rate > 30) return null;
  return Math.round(rate);
}

function faceMotionScore(samples: RgbSample[]): number {
  const g = samples.map((s) => s.g);
  const diffs = [];
  for (let i = 1; i < g.length; i++) diffs.push(Math.abs(g[i] - g[i - 1]));
  const m = mean(diffs);
  // Large frame-to-frame jumps mean the head moved.
  return clamp01(1 - m / 6);
}

function estimateFs(times: number[]): number {
  if (times.length < 2) return 0;
  const dts: number[] = [];
  for (let i = 1; i < times.length; i++) dts.push(times[i] - times[i - 1]);
  const med = median(dts);
  return med > 0 ? 1000 / med : 0;
}

function detrend(x: number[], window: number): number[] {
  const ma = movingAverage(x, window);
  return x.map((v, i) => v - ma[i]);
}

function movingAverage(x: number[], window: number): number[] {
  const w = Math.max(1, window);
  const out = new Array<number>(x.length);
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i];
    if (i >= w) sum -= x[i - w];
    const n = Math.min(i + 1, w);
    out[i] = sum / n;
  }
  return out;
}

function findPeaks(x: number[], minDist: number): number[] {
  const peaks: number[] = [];
  const thresh = percentile(x, 0.6);
  for (let i = 1; i < x.length - 1; i++) {
    if (x[i] > x[i - 1] && x[i] >= x[i + 1] && x[i] > thresh) {
      if (peaks.length === 0 || i - peaks[peaks.length - 1] >= minDist) {
        peaks.push(i);
      } else if (x[i] > x[peaks[peaks.length - 1]]) {
        peaks[peaks.length - 1] = i;
      }
    }
  }
  return peaks;
}

function rmssd(ibi: number[]): number {
  let sum = 0;
  for (let i = 1; i < ibi.length; i++) {
    const d = ibi[i] - ibi[i - 1];
    sum += d * d;
  }
  return Math.sqrt(sum / (ibi.length - 1));
}

function mean(x: number[]): number {
  return x.reduce((a, b) => a + b, 0) / x.length;
}
function stdev(x: number[]): number {
  const m = mean(x);
  return Math.sqrt(mean(x.map((v) => (v - m) ** 2)));
}
function median(x: number[]): number {
  const s = [...x].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function percentile(x: number[], p: number): number {
  const s = [...x].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
}
function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Synthetic finger signal for tests and the in-app demo scan; optional breathing wander. */
export function synthesizeFinger(bpm: number, seconds: number, fs = 30, breathsPerMin = 0): RgbSample[] {
  const n = Math.round(seconds * fs);
  const out: RgbSample[] = [];
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < n; i++) {
    const t = t0 + (i * 1000) / fs;
    const phase = (2 * Math.PI * bpm * i) / (fs * 60);
    const pulse = Math.sin(phase) * 8;
    const breath = breathsPerMin ? Math.sin((2 * Math.PI * breathsPerMin * i) / (fs * 60)) * 5 : 0;
    out.push({ t, r: 180 + pulse + breath, g: 40 + pulse * 0.2 + breath * 0.2, b: 36 });
  }
  return out;
}
