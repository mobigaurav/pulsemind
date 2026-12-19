import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAppStore } from "@/store/appStore";
import { readHealthHistory, readHealthSnapshot } from "./index";

const HISTORY_TTL_MS = 3 * 60 * 60 * 1000;
let lastHistoryAt = 0;

/** Pulls today's snapshot on focus and backfills 30 days of history at most every few hours. */
export function useHealthSync() {
  const connected = useAppStore((s) => s.settings.healthConnected);
  const applySnapshot = useAppStore((s) => s.applySnapshot);
  const mergeHistory = useAppStore((s) => s.mergeHistory);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(
    async (force = false) => {
      if (!connected) return;
      setBusy(true);
      try {
        const snap = await readHealthSnapshot();
        applySnapshot(snap);
        if (force || Date.now() - lastHistoryAt > HISTORY_TTL_MS) {
          const history = await readHealthHistory(30);
          if (history.length) {
            mergeHistory(history);
            lastHistoryAt = Date.now();
          }
        }
      } catch {
        /* a denied type or missing store just leaves blanks */
      } finally {
        setBusy(false);
      }
    },
    [applySnapshot, connected, mergeHistory],
  );

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  return { busy, refresh, connected };
}
