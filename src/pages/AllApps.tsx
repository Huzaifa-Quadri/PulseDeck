import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApps } from '../store/AppsContext';
import { AppCard } from '../components/AppCard';
import { AppFormModal } from '../components/AppFormModal';
import { effectiveStatus } from '../lib/format';
import type { MonitoredApp } from '../lib/api';

type Filter = 'all' | 'up' | 'down' | 'paused';

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'up', label: 'Alive' },
  { key: 'down', label: 'Down' },
  { key: 'paused', label: 'Paused' },
];

export function AllApps() {
  const { apps, loading, error, pulses, refresh } = useApps();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MonitoredApp | null>(null);

  const counts = useMemo(() => {
    const c = { all: apps.length, up: 0, down: 0, paused: 0 };
    for (const a of apps) {
      const s = effectiveStatus(a);
      if (s === 'up') c.up++;
      else if (s === 'down') c.down++;
      else if (s === 'paused') c.paused++;
    }
    return c;
  }, [apps]);

  const visible = useMemo(() => {
    return apps.filter((a) => {
      const s = effectiveStatus(a);
      const matchFilter = filter === 'all' ? true : s === filter;
      const q = query.trim().toLowerCase();
      const matchQuery = !q || a.name.toLowerCase().includes(q) || a.url.toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
  }, [apps, filter, query]);

  function openAdd() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(app: MonitoredApp) {
    setEditing(app);
    setModalOpen(true);
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">All Apps</h1>
          <p className="mt-1 text-sm text-slate-400">
            {counts.all} monitored · {counts.up} alive · {counts.down} down · {counts.paused} paused
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition hover:brightness-110"
        >
          <span className="text-lg leading-none">+</span> Add app
        </button>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-white/10 bg-white/[0.02] p-1">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`relative rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                filter === f.key ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {filter === f.key && (
                <motion.span
                  layoutId="filter-active"
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-violet-500/30 to-cyan-400/20"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative">
                {f.label}
                <span className="ml-1.5 text-xs text-slate-500">{counts[f.key]}</span>
              </span>
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or URL…"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-violet-400/50"
        />
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error} — is the backend running at <code>{import.meta.env.VITE_API_URL || 'http://localhost:4000'}</code>?
        </div>
      )}

      {loading ? (
        <SkeletonGrid />
      ) : visible.length === 0 ? (
        <EmptyState onAdd={openAdd} hasApps={apps.length > 0} />
      ) : (
        <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {visible.map((app) => (
              <AppCard
                key={app._id}
                app={app}
                pulseAt={pulses[app._id]}
                onChanged={refresh}
                onEdit={openEdit}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <AppFormModal
        open={modalOpen}
        editing={editing}
        onClose={() => setModalOpen(false)}
        onSaved={refresh}
      />
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="glass h-56 animate-pulse rounded-2xl" />
      ))}
    </div>
  );
}

function EmptyState({ onAdd, hasApps }: { onAdd: () => void; hasApps: boolean }) {
  return (
    <div className="glass card-glow grid place-items-center rounded-2xl px-6 py-20 text-center">
      <div className="animate-float mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-400/20">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" strokeWidth="2">
          <path d="M2 12h4l2-6 4 12 2-6h6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-white">
        {hasApps ? 'No apps match this filter' : 'No apps yet'}
      </h3>
      <p className="mt-1 max-w-sm text-sm text-slate-400">
        {hasApps
          ? 'Try a different filter or clear your search.'
          : 'Add your first deployed project to start keeping it warm and watching its uptime.'}
      </p>
      {!hasApps && (
        <button
          onClick={onAdd}
          className="mt-5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition hover:brightness-110"
        >
          + Add your first app
        </button>
      )}
    </div>
  );
}
