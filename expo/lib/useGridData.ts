// Readings open at once from the last known value, then refresh: on mount, on pull, and on return after two minutes.
// A failed or empty refresh never replaces saved figures; the screen says they're saved and from when.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { decodeSaved, encodeSaved, failureKind, type FailureKind } from "./gridStatus";

const memory = new Map<string, { data: unknown; at: number | undefined; checked: number }>();
const STALE_MS = 2 * 60 * 1000;

interface State<T> {
  data: T | undefined;
  /** When `data` arrived from the server (ms), if known. */
  savedAt: number | undefined;
  failed: boolean;
  /** Why the last load failed; null when it didn't. */
  failure: FailureKind | null;
  refreshing: boolean;
  /** A Retry tap is in flight. */
  retrying: boolean;
}

class EmptyGridData extends Error {
  // Treated like our server answering 5xx: NESO sent nothing usable.
  readonly status = 502;
}

export function useGridData<T>(key: string, load: () => Promise<T>, usable?: (data: T) => boolean) {
  const initial = (k: string): State<T> => {
    const m = memory.get(k);
    return { data: m?.data as T | undefined, savedAt: m?.at, failed: false, failure: null, refreshing: false, retrying: false };
  };
  const [state, setState] = useState<State<T>>(() => initial(key));
  const loadRef = useRef(load);
  const usableRef = useRef(usable);
  const keyRef = useRef(key);
  useEffect(() => {
    loadRef.current = load;
    usableRef.current = usable;
    keyRef.current = key;
  });

  const run = useCallback(
    async (mode: "auto" | "pull" | "retry") => {
      if (mode === "pull") setState((s) => ({ ...s, refreshing: true }));
      if (mode === "retry") setState((s) => ({ ...s, retrying: true }));
      try {
        const data = await loadRef.current();
        if (usableRef.current && !usableRef.current(data)) throw new EmptyGridData("No usable grid data");
        const at = Date.now();
        memory.set(key, { data, at, checked: at });
        AsyncStorage.setItem(`gridsense.cache.${key}`, encodeSaved(data, at)).catch(() => {});
        if (keyRef.current === key) setState({ data, savedAt: at, failed: false, failure: null, refreshing: false, retrying: false });
      } catch (error) {
        const last = memory.get(key);
        if (last) last.checked = Date.now();
        if (keyRef.current === key) {
          setState((s) => ({ ...s, failed: true, failure: failureKind(error), refreshing: false, retrying: false }));
        }
      }
    },
    [key],
  );

  useEffect(() => {
    let live = true;
    setState(initial(key));
    if (!memory.has(key)) {
      AsyncStorage.getItem(`gridsense.cache.${key}`)
        .then((raw) => {
          const saved = decodeSaved<T>(raw);
          if (!live || !saved) return;
          if (usableRef.current && !usableRef.current(saved.data)) return;
          setState((s) => (s.data === undefined ? { ...s, data: saved.data, savedAt: saved.at } : s));
        })
        .catch(() => {});
    }
    void run("auto");
    return () => {
      live = false;
    };
    // `initial` only reads the cache for `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, run]);

  useFocusEffect(
    useCallback(() => {
      const last = memory.get(key);
      if (last && Date.now() - last.checked > STALE_MS) void run("auto");
    }, [key, run]),
  );

  return {
    ...state,
    /** Saved figures are on screen but the last refresh failed. */
    stale: state.failed && state.data !== undefined,
    refresh: () => run("pull"),
    retry: () => run("retry"),
  };
}
