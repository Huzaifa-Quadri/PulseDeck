import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, type MonitoredApp } from '../lib/api';
import { useToast } from './Toast';
import { StatusPill } from './StatusPill';
import { HeartbeatLine } from './HeartbeatLine';
import { effectiveStatus, fmtLatency, nextCheckIn, statusMeta, timeAgo } from '../lib/format';

interface Props {
  app: MonitoredApp;
  pulseAt?: number;
  onChanged: () => void;
  onEdit: (app: MonitoredApp) => void;
}

export function AppCard({ app, pulseAt, onChanged, onEdit }: Props) {
  const { push } = useToast();
  const [busy, setBusy] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const [, force] = useState(0);
  const lastPulse = useRef<number | undefined>(undefined);

  const eff = effectiveStatus(app);
  const meta = statusMeta[eff] ?? statusMeta.unknown;
  const lineColor =
    eff === 'up' ? '#34d399' : eff === 'down' ? '#fb7185' : eff === 'paused' ? '#fbbf24' : '#94a3b8';

  // Fire pulse animation when a new check arrives for this app.
  useEffect(() => {
    if (pulseAt && pulseAt !== lastPulse.current) {
      lastPulse.current = pulseAt;
      setPulsing(true);
      const t = setTimeout(() => setPulsing(false), 900);
      return () => clearTimeout(t);
    }
  }, [pulseAt]);

  // Re-render once a second so the countdown stays live.
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  async function togglePause() {
    setBusy(true);
    try {
      await api.updateApp(app._id, { paused: !app.paused });
      push(app.paused ? 'Resumed checks' : 'Paused checks', 'info');
      onChanged();
    } catch (e) {
      push((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function checkNow() {
    setBusy(true);
    try {
      await api.checkNow(app._id);
      onChanged();
    } catch (e) {
      push((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete "${app.name}" and its history?`)) return;
    setBusy(true);
    try {
      await api.deleteApp(app._id);
      push('App deleted', 'info');
      onChanged();
    } catch (e) {
      push((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className={`glass card-glow group relative overflow-hidden rounded-2xl p-5 ${
        pulsing ? 'animate-heartbeat' : ''
      }`}
      style={pulsing ? ({ ['--ring-color' as string]: `${lineColor}99` }) : undefined}
    >
      {/* top accent glow by status */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-px h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${lineColor}, transparent)` }}
      />
      {pulsing && <div className="animate-ring pointer-events-none absolute inset-0 rounded-2xl" />}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/apps/${app._id}`}
            className="truncate text-base font-semibold text-white hover:text-violet-300"
          >
            {app.name}
          </Link>
          <a
            href={app.url}
            target="_blank"
            rel="noreferrer"
            className="mt-0.5 block truncate text-xs text-slate-400 hover:text-slate-200"
          >
            {app.url}
          </a>
        </div>
        <StatusPill status={eff} pulse={pulsing} />
      </div>

      {/* heartbeat trace */}
      <div className="my-4 rounded-xl border border-white/5 bg-black/20 px-2 py-1">
        <HeartbeatLine color={lineColor} active={eff === 'up'} />
      </div>

      {/* metrics */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <Metric label="Uptime" value={`${app.uptimePct.toFixed(1)}%`} accent={meta.color} />
        <Metric label="Latency" value={fmtLatency(app.lastLatencyMs)} />
        <Metric
          label={app.paused ? 'Status' : 'Next check'}
          value={app.paused ? 'Paused' : nextCheckIn(app.lastCheckedAt, app.interval)}
        />
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span>every {app.interval}m · {app.healthPath || '/health'}</span>
        <span>checked {timeAgo(app.lastCheckedAt)}</span>
      </div>

      {/* actions */}
      <div className="mt-4 flex items-center gap-1.5">
        <button
          onClick={togglePause}
          disabled={busy}
          className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.07] disabled:opacity-50"
        >
          {app.paused ? '▶ Resume' : '⏸ Pause'}
        </button>
        <button
          onClick={checkNow}
          disabled={busy}
          className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.07] disabled:opacity-50"
        >
          ⟳ Check
        </button>
        <button
          onClick={() => onEdit(app)}
          disabled={busy}
          className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-white/[0.07] disabled:opacity-50"
          aria-label="Edit"
        >
          ✎
        </button>
        <button
          onClick={remove}
          disabled={busy}
          className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
          aria-label="Delete"
        >
          🗑
        </button>
      </div>
    </motion.div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-2 py-2">
      <p className={`text-sm font-semibold ${accent ?? 'text-white'}`}>{value}</p>
      <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-400">{label}</p>
    </div>
  );
}
