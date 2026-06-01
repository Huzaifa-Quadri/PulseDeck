import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, type MonitoredApp } from '../lib/api';
import { useEventStream, type CheckEvent } from '../hooks/useEventStream';

interface AppsContextValue {
  apps: MonitoredApp[];
  loading: boolean;
  error: string | null;
  sseConnected: boolean;
  /** appId -> last pulse timestamp; bump triggers the card heartbeat animation. */
  pulses: Record<string, number>;
  refresh: () => Promise<void>;
  onCheck: (cb: (e: CheckEvent) => void) => () => void;
}

const Ctx = createContext<AppsContextValue | null>(null);

export function useApps(): AppsContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApps must be used within AppsProvider');
  return ctx;
}

export function AppsProvider({ children }: { children: ReactNode }) {
  const [apps, setApps] = useState<MonitoredApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pulses, setPulses] = useState<Record<string, number>>({});
  const subscribers = useRef(new Set<(e: CheckEvent) => void>());

  const refresh = useCallback(async () => {
    try {
      const data = await api.listApps();
      setApps(data);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const { connected } = useEventStream((e) => {
    // Patch the matching app in place for instant feedback.
    setApps((prev) =>
      prev.map((a) =>
        a._id === e.appId
          ? {
              ...a,
              status: e.status,
              lastStatusCode: e.statusCode,
              lastLatencyMs: e.latencyMs,
              lastError: e.error,
              lastCheckedAt: e.at,
            }
          : a,
      ),
    );
    setPulses((p) => ({ ...p, [e.appId]: Date.now() }));
    subscribers.current.forEach((cb) => cb(e));
  });

  const onCheck = useCallback((cb: (e: CheckEvent) => void) => {
    subscribers.current.add(cb);
    return () => subscribers.current.delete(cb);
  }, []);

  const value = useMemo<AppsContextValue>(
    () => ({ apps, loading, error, sseConnected: connected, pulses, refresh, onCheck }),
    [apps, loading, error, connected, pulses, refresh, onCheck],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
