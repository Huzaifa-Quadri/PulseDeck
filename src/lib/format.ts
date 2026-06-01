export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.round(diff / 1000);
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function nextCheckIn(
  lastCheckedAt: string | null | undefined,
  intervalMin: number,
): string {
  if (!lastCheckedAt) return 'soon';
  const next = new Date(lastCheckedAt).getTime() + intervalMin * 60000;
  const diff = next - Date.now();
  if (diff <= 0) return 'due now';
  const m = Math.floor(diff / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  if (m <= 0) return `${s}s`;
  return `${m}m ${s}s`;
}

export function fmtLatency(ms: number | null | undefined): string {
  if (ms == null) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const statusMeta: Record<
  string,
  { label: string; color: string; bg: string; dot: string }
> = {
  up: { label: 'Alive', color: 'text-emerald-300', bg: 'bg-emerald-500/10', dot: 'bg-emerald-400' },
  down: { label: 'Down', color: 'text-rose-300', bg: 'bg-rose-500/10', dot: 'bg-rose-400' },
  paused: { label: 'Paused', color: 'text-amber-300', bg: 'bg-amber-500/10', dot: 'bg-amber-400' },
  unknown: { label: 'Unknown', color: 'text-slate-300', bg: 'bg-slate-500/10', dot: 'bg-slate-400' },
};

export function effectiveStatus(app: { status: string; paused: boolean }): string {
  return app.paused ? 'paused' : app.status;
}
