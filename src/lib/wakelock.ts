import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
}

type WakeLockApi = {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
};

/**
 * Screen Wake Lock with graceful fallback: `supported` is false on
 * devices/browsers without the API, and the lock silently re-acquires
 * after tab visibility changes while `active` is requested.
 */
export function useWakeLock(active: boolean) {
  const [supported, setSupported] = useState(true);
  const [engaged, setEngaged] = useState(false);
  const sentinel = useRef<WakeLockSentinelLike | null>(null);

  const release = useCallback(() => {
    sentinel.current?.release().catch(() => undefined);
    sentinel.current = null;
    setEngaged(false);
  }, []);

  const acquire = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      setSupported(false);
      return;
    }
    try {
      const wl = (navigator as unknown as { wakeLock: WakeLockApi }).wakeLock;
      sentinel.current = await wl.request('screen');
      setEngaged(true);
      sentinel.current.addEventListener('release', () => setEngaged(false));
    } catch {
      setEngaged(false);
    }
  }, []);

  useEffect(() => {
    if (!active) {
      release();
      return;
    }
    void acquire();

    const onVisible = () => {
      if (document.visibilityState === 'visible' && active && !sentinel.current) {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      release();
    };
  }, [active, acquire, release]);

  return { supported, engaged };
}
