import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, type Stats, type TimelinePoint } from '../lib/api';
import { useApps } from '../store/AppsContext';
import { StatCard } from '../components/StatCard';
import { HeartbeatLine } from '../components/HeartbeatLine';
import { StatusPill } from '../components/StatusPill';
import { effectiveStatus, fmtLatency, timeAgo } from '../lib/format';

export function Dashboard() {
  const { apps, onCheck } = useApps();
  const [stats, setStats] = useState<Stats | null>(null);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);

  const load = useCallback(async () => {
    try {
      const [s, t] = await Promise.all([api.stats(), api.timeline(24)]);
      setStats(s);
      setTimeline(t);
    } catch {
      /* surfaced on the apps page */
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  // Refresh aggregates shortly after any live check lands.
  useEffect(() => onCheck(() => setTimeout(load, 400)), [onCheck, load]);

  const chartData = timeline.map((p) => ({
    time: new Date(p.bucket).toLocaleTimeString([], { hour: '2-digit' }),
    uptime: p.uptimePct,
    latency: p.avgLatency,
  }));

  const recent = [...apps]
    .filter((a) => a.lastCheckedAt)
    .sort((a, b) => new Date(b.lastCheckedAt!).getTime() - new Date(a.lastCheckedAt!).getTime())
    .slice(0, 6);

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-white">
          Welcome back to <span className="text-gradient">PulseDeck</span>
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Live pulse of every deployment — kept warm around the clock.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total apps"
          value={stats?.total ?? 0}
          accent="from-violet-500 to-fuchsia-500"
          icon={<DotIcon />}
        />
        <StatCard
          label="Alive"
          value={stats?.up ?? 0}
          accent="from-emerald-500 to-teal-400"
          icon={<UpIcon />}
          delay={0.05}
        />
        <StatCard
          label="Down"
          value={stats?.down ?? 0}
          accent="from-rose-500 to-orange-400"
          icon={<DownIcon />}
          delay={0.1}
        />
        <StatCard
          label="Avg uptime"
          value={stats?.avgUptime ?? 100}
          suffix="%"
          decimals={1}
          accent="from-cyan-500 to-blue-500"
          icon={<PctIcon />}
          delay={0.15}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MiniStat label="Paused" value={`${stats?.paused ?? 0}`} />
        <MiniStat label="Avg latency" value={fmtLatency(stats?.avgLatency ?? 0)} />
        <MiniStat label="Checks today" value={`${stats?.callsToday ?? 0}`} />
        <div className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
          <div className="flex-1">
            <p className="text-xs uppercase tracking-wide text-slate-400">Live pulse</p>
            <HeartbeatLine color="#22d3ee" active={(stats?.up ?? 0) > 0} className="h-8" />
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Uptime + latency chart */}
        <div className="glass card-glow rounded-2xl p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-white">Uptime &amp; latency · last 24h</h2>
            <span className="text-xs text-slate-500">hourly</span>
          </div>
          {chartData.length === 0 ? (
            <div className="grid h-64 place-items-center text-sm text-slate-500">
              No data yet — checks will appear here.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={256}>
              <AreaChart data={chartData} margin={{ left: -18, right: 6, top: 8 }}>
                <defs>
                  <linearGradient id="upFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: '#0f1222',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 12,
                    color: '#fff',
                  }}
                />
                <Area type="monotone" dataKey="uptime" stroke="#34d399" strokeWidth={2} fill="url(#upFill)" name="Uptime %" />
                <Line type="monotone" dataKey="latency" stroke="#22d3ee" strokeWidth={1.5} dot={false} name="Latency ms" yAxisId={0} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Recent activity */}
        <div className="glass card-glow rounded-2xl p-5">
          <h2 className="mb-3 font-semibold text-white">Recent activity</h2>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">No checks recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {recent.map((a) => (
                <li key={a._id}>
                  <Link
                    to={`/apps/${a._id}`}
                    className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5 transition hover:bg-white/[0.05]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{a.name}</p>
                      <p className="text-xs text-slate-500">{timeAgo(a.lastCheckedAt)}</p>
                    </div>
                    <StatusPill status={effectiveStatus(a)} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-2xl px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold text-white">{value}</p>
    </div>
  );
}

const ic = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2 } as const;
function DotIcon() {
  return <svg {...ic}><circle cx="12" cy="12" r="9" /></svg>;
}
function UpIcon() {
  return <svg {...ic}><path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function DownIcon() {
  return <svg {...ic}><path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" /></svg>;
}
function PctIcon() {
  return <svg {...ic}><path d="M19 5L5 19M7 7h.01M17 17h.01" strokeLinecap="round" /></svg>;
}
