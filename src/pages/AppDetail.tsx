import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, type CheckRecord, type MonitoredApp } from '../lib/api';
import { useApps } from '../store/AppsContext';
import { useToast } from '../components/Toast';
import { StatusPill } from '../components/StatusPill';
import { HeartbeatLine } from '../components/HeartbeatLine';
import { effectiveStatus, fmtLatency, fmtTime, timeAgo } from '../lib/format';

type Range = '24h' | '7d' | '30d';

export function AppDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { push } = useToast();
  const { onCheck, refresh } = useApps();
  const [app, setApp] = useState<MonitoredApp | null>(null);
  const [history, setHistory] = useState<CheckRecord[]>([]);
  const [range, setRange] = useState<Range>('24h');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [a, h] = await Promise.all([api.getApp(id), api.history(id, range)]);
      setApp(a);
      setHistory(h);
    } catch (e) {
      push((e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, range, push]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(
    () => onCheck((e) => {
      if (e.appId === id) setTimeout(load, 400);
    }),
    [onCheck, id, load],
  );

  const latencySeries = useMemo(
    () =>
      history.map((h) => ({
        t: fmtTime(h.timestamp),
        latency: h.latencyMs ?? 0,
        ok: h.ok,
      })),
    [history],
  );

  // Uptime buckets for a quick bar visual (ok=1, fail=0 per check).
  const uptimeBars = useMemo(
    () =>
      history.map((h) => ({
        t: fmtTime(h.timestamp),
        value: h.ok ? 1 : 0,
        ok: h.ok,
      })),
    [history],
  );

  async function checkNow() {
    if (!id) return;
    setBusy(true);
    try {
      await api.checkNow(id);
      await load();
      refresh();
    } catch (e) {
      push((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function togglePause() {
    if (!app) return;
    setBusy(true);
    try {
      const updated = await api.updateApp(app._id, { paused: !app.paused });
      setApp(updated);
      refresh();
      push(updated.paused ? 'Paused' : 'Resumed', 'info');
    } catch (e) {
      push((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!app || !confirm(`Delete "${app.name}"?`)) return;
    try {
      await api.deleteApp(app._id);
      refresh();
      navigate('/apps');
    } catch (e) {
      push((e as Error).message, 'error');
    }
  }

  if (loading) {
    return <div className="glass h-72 animate-pulse rounded-2xl" />;
  }
  if (!app) {
    return (
      <div className="glass rounded-2xl p-8 text-center text-slate-400">
        App not found. <Link to="/apps" className="text-violet-300">Back to all apps</Link>
      </div>
    );
  }

  const eff = effectiveStatus(app);
  const lineColor = eff === 'up' ? '#34d399' : eff === 'down' ? '#fb7185' : '#94a3b8';

  return (
    <div>
      <Link to="/apps" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        ← All apps
      </Link>

      {/* Header */}
      <div className="glass card-glow mb-6 rounded-2xl p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="truncate text-2xl font-bold text-white">{app.name}</h1>
              <StatusPill status={eff} />
            </div>
            <a href={app.url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-sm text-slate-400 hover:text-slate-200">
              {app.url}{app.healthPath || '/health'}
            </a>
          </div>
          <div className="flex shrink-0 gap-2">
            <button onClick={checkNow} disabled={busy} className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm text-slate-200 hover:bg-white/[0.07] disabled:opacity-50">
              ⟳ Check now
            </button>
            <button onClick={togglePause} disabled={busy} className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm text-slate-200 hover:bg-white/[0.07] disabled:opacity-50">
              {app.paused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button onClick={remove} className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2 text-sm text-rose-300 hover:bg-rose-500/20">
              🗑
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-white/5 bg-black/20 px-3 py-1.5">
          <HeartbeatLine color={lineColor} active={eff === 'up'} />
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Uptime" value={`${app.uptimePct.toFixed(1)}%`} />
          <Stat label="Last latency" value={fmtLatency(app.lastLatencyMs)} />
          <Stat label="Last status" value={app.lastStatusCode ? String(app.lastStatusCode) : '—'} />
          <Stat label="Last checked" value={timeAgo(app.lastCheckedAt)} />
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Interval: every {app.interval} min · Total checks: {app.totalChecks} · Alert: {app.alertEmail || 'server default'}
          {app.lastError && eff === 'down' && (
            <span className="ml-2 text-rose-300">· Last error: {app.lastError}</span>
          )}
        </p>
      </div>

      {/* Range toggle */}
      <div className="mb-4 flex gap-1 rounded-xl border border-white/10 bg-white/[0.02] p-1 w-max">
        {(['24h', '7d', '30d'] as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              range === r ? 'bg-gradient-to-r from-violet-500/30 to-cyan-400/20 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Response time">
          {latencySeries.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={latencySeries} margin={{ left: -18, right: 6, top: 8 }}>
                <defs>
                  <linearGradient id="latFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="t" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={40} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="latency" stroke="#22d3ee" strokeWidth={2} fill="url(#latFill)" name="ms" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Up / down per check">
          {uptimeBars.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={uptimeBars} margin={{ left: -28, right: 6, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="t" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={40} />
                <YAxis domain={[0, 1]} ticks={[0, 1]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => (v === 1 ? 'Up' : 'Down')} />
                <Bar dataKey="value" radius={[2, 2, 0, 0]} fill="#34d399" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* History log */}
      <div className="glass card-glow mt-4 rounded-2xl p-5">
        <h2 className="mb-3 font-semibold text-white">Check history</h2>
        {history.length === 0 ? (
          <Empty />
        ) : (
          <div className="max-h-96 overflow-auto rounded-xl border border-white/5">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-ink-850/90 text-xs uppercase tracking-wide text-slate-500 backdrop-blur">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Time</th>
                  <th className="px-4 py-2.5 font-medium">Result</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Latency</th>
                  <th className="px-4 py-2.5 font-medium">Error</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((h) => (
                  <tr key={h._id} className="border-t border-white/5">
                    <td className="px-4 py-2.5 text-slate-300">{fmtTime(h.timestamp)}</td>
                    <td className="px-4 py-2.5">
                      <span className={h.ok ? 'text-emerald-300' : 'text-rose-300'}>
                        {h.ok ? '● Up' : '● Down'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{h.statusCode ?? '—'}</td>
                    <td className="px-4 py-2.5 text-slate-300">{fmtLatency(h.latencyMs)}</td>
                    <td className="px-4 py-2.5 text-slate-500">{h.error ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const tooltipStyle = {
  background: '#0f1222',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  color: '#fff',
} as const;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-base font-semibold text-white">{value}</p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass card-glow rounded-2xl p-5">
      <h2 className="mb-3 font-semibold text-white">{title}</h2>
      {children}
    </div>
  );
}

function Empty() {
  return <div className="grid h-52 place-items-center text-sm text-slate-500">No data in this range yet.</div>;
}
