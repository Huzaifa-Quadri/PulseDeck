import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../lib/api';

export interface CheckEvent {
  appId: string;
  ok: boolean;
  status: 'up' | 'down' | 'unknown';
  statusCode: number | null;
  latencyMs: number | null;
  error: string | null;
  at: string;
}

/**
 * Subscribes to the backend SSE stream. Returns the latest check event plus a
 * connection flag. Auto-reconnects via the browser's built-in EventSource retry.
 */
export function useEventStream(onCheck?: (e: CheckEvent) => void) {
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<CheckEvent | null>(null);
  const cbRef = useRef(onCheck);
  useEffect(() => {
    cbRef.current = onCheck;
  }, [onCheck]);

  useEffect(() => {
    const es = new EventSource(`${API_URL}/api/stream`);

    es.addEventListener('connected', () => setConnected(true));
    es.addEventListener('check', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as CheckEvent;
        setLastEvent(data);
        cbRef.current?.(data);
      } catch {
        /* ignore malformed */
      }
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    return () => es.close();
  }, []);

  return { connected, lastEvent };
}
