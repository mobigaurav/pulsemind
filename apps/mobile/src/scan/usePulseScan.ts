import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";

import {
  getCameraPermissionStatus,
  requestCameraPermission,
  type PpgSample,
} from "../../modules/ppg-camera";
import { analyzePpg, fingerCovered, synthesizeFinger, type PpgResult, type ScanMode } from "@/signal/ppg";

const DURATION: Record<ScanMode, number> = { finger: 16_000, face: 30_000 };

export function usePulseScan(mode: ScanMode) {
  const [samples, setSamples] = useState<PpgSample[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState(mode === "finger" ? "Cover the camera and flash" : "Center your face in the oval");
  const [result, setResult] = useState<PpgResult | null>(null);
  const [permission, setPermission] = useState<string>("undetermined");
  const buf = useRef<PpgSample[]>([]);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const ensurePermission = useCallback(async () => {
    let status = await getCameraPermissionStatus();
    if (status !== "granted") status = await requestCameraPermission();
    setPermission(status);
    return status === "granted";
  }, []);

  const onSample = useCallback(
    (sample: PpgSample) => {
      if (!started.current) return;
      buf.current.push(sample);
      if (buf.current.length > 900) buf.current.shift();
      if (mode === "finger") {
        setHint(fingerCovered(buf.current) ? "Hold still" : "Cover the camera and flash fully");
      } else {
        setHint("Hold still, look at the camera");
      }
      setSamples([...buf.current.slice(-90)]);
    },
    [mode],
  );

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    started.current = 0;
    setRunning(false);
  }, []);

  const finish = useCallback(() => {
    const analyzed = analyzePpg(buf.current, mode);
    setResult(analyzed);
    stop();
  }, [mode, stop]);

  const start = useCallback(async () => {
    setResult(null);
    buf.current = [];
    setSamples([]);
    setProgress(0);

    if (Platform.OS === "web") {
      // Web preview cannot open the native camera module; run a labeled demo.
      setRunning(true);
      started.current = Date.now();
      const demo = synthesizeFinger(72, DURATION[mode] / 1000, 30, 12);
      let i = 0;
      timer.current = setInterval(() => {
        const chunk = demo.slice(i, i + 3);
        i += 3;
        chunk.forEach((s) => onSample({ ...s, t: Date.now() }));
        const p = Math.min(1, (Date.now() - started.current) / DURATION[mode]);
        setProgress(p);
        if (p >= 1) {
          buf.current = demo;
          finish();
        }
      }, 100);
      return;
    }

    const ok = await ensurePermission();
    if (!ok) {
      setHint("Camera permission is required to scan.");
      return;
    }
    setRunning(true);
    started.current = Date.now();
    timer.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - started.current) / DURATION[mode]);
      setProgress(p);
      if (p >= 1) finish();
    }, 120);
  }, [ensurePermission, finish, mode, onSample]);

  return {
    samples,
    running,
    progress,
    hint,
    result,
    permission,
    onSample,
    start,
    stop,
    ensurePermission,
    setHint,
  };
}
