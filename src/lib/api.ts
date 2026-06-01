export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:4000';

export type AppStatus = 'up' | 'down' | 'unknown';

export interface MonitoredApp {
  _id: string;
  name: string;
  url: string;
  healthPath: string;
  interval: number;
  paused: boolean;
  alertEmail: string;
  status: AppStatus;
  lastCheckedAt: string | null;
  lastStatusCode: number | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  uptimePct: number;
  totalChecks: number;
  upChecks: number;
  consecutiveFailures: number;
  createdAt: string;
  updatedAt: string;
}

export interface CheckRecord {
  _id: string;
  appId: string;
  timestamp: string;
  ok: boolean;
  statusCode: number | null;
  latencyMs: number | null;
  error: string | null;
}

export interface Stats {
  total: number;
  up: number;
  down: number;
  paused: number;
  avgUptime: number;
  avgLatency: number;
  callsToday: number;
}

export interface TimelinePoint {
  bucket: string;
  uptimePct: number;
  avgLatency: number;
  total: number;
}

export interface CreateAppInput {
  name: string;
  url: string;
  healthPath?: string;
  interval?: number;
  alertEmail?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listApps: (status?: string) =>
    request<MonitoredApp[]>(`/api/apps${status && status !== 'all' ? `?status=${status}` : ''}`),
  getApp: (id: string) => request<MonitoredApp>(`/api/apps/${id}`),
  createApp: (input: CreateAppInput) =>
    request<MonitoredApp>('/api/apps', { method: 'POST', body: JSON.stringify(input) }),
  updateApp: (id: string, patch: Partial<CreateAppInput & { paused: boolean }>) =>
    request<MonitoredApp>(`/api/apps/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteApp: (id: string) =>
    request<{ ok: boolean }>(`/api/apps/${id}`, { method: 'DELETE' }),
  checkNow: (id: string) =>
    request<{ result: unknown; app: MonitoredApp }>(`/api/apps/${id}/check`, { method: 'POST' }),
  history: (id: string, range: '24h' | '7d' | '30d') =>
    request<CheckRecord[]>(`/api/apps/${id}/history?range=${range}`),
  stats: () => request<Stats>('/api/stats'),
  timeline: (hours = 24) => request<TimelinePoint[]>(`/api/stats/timeline?hours=${hours}`),
};
