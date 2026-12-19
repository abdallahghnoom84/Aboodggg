import { useCallback, useEffect, useRef, useState } from 'react';

export function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLS(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable (private mode) — keep going in-memory
  }
}

/** State synced to localStorage, written on every change. */
export function usePersistentState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readLS(key, fallback));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      // normalize stored value (e.g. version upgrades)
      writeLS(key, value);
      return;
    }
    writeLS(key, value);
  }, [key, value]);

  return [value, setValue] as const;
}

/** Always-current localStorage-backed list helpers (notes, sessions, subject chips). */
export function usePersistentList<T>(key: string, fallback: T[]) {
  const [items, setItems] = useState<T[]>(() => readLS(key, fallback));

  const persist = useCallback(
    (next: T[]) => {
      setItems(next);
      writeLS(key, next);
    },
    [key]
  );

  return { items, setItems: persist };
}

export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
