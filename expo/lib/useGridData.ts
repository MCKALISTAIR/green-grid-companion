// Readings open at once from the last known value, then refresh: on mount, on pull, and on return after two minutes.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

const memory = new Map<string, { data: unknown; at: number }>();
const STALE_MS = 2 * 60 * 1000;

interface State<T> {
  data: T | undefined;
  failed: boolean;
  refreshing: boolean;
}

export function useGridData<T>(key: string, load: () => Promise<T>) {
  const initial = (k: string): State<T> => ({ data: memory.get(k)?.data as T | undefined, failed: false, refreshing: false });
  const [state, setState] = useState<State<T>>(() => initial(key));
  const loadRef = useRef(load);
  const keyRef = useRef(key);
  useEffect(() => {
    loadRef.current = load;
    keyRef.current = key;
  });

  const run = useCallback(
    async (manual: boolean) => {
      if (manual) setState((s) => ({ ...s, refreshing: true }));
      try {
        const data = await loadRef.current();
        memory.set(key, { data, at: Date.now() });
        AsyncStorage.setItem(`gridsense.cache.${key}`, JSON.stringify(data)).catch(() => {});
        if (keyRef.current === key) setState({ data, failed: false, refreshing: false });
      } catch {
        if (keyRef.current === key) setState((s) => ({ ...s, failed: true, refreshing: false }));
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
          if (!live || !raw) return;
          const data = JSON.parse(raw) as T;
          setState((s) => (s.data === undefined ? { ...s, data } : s));
        })
        .catch(() => {});
    }
    void run(false);
    return () => {
      live = false;
    };
    // `initial` only reads the cache for `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, run]);

  useFocusEffect(
    useCallback(() => {
      const last = memory.get(key);
      if (last && Date.now() - last.at > STALE_MS) void run(false);
    }, [key, run]),
  );

  return { ...state, refresh: () => run(true), retry: () => run(false) };
}
