import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

const nav = [
  { to: '/', label: 'Dashboard', icon: GridIcon, end: true },
  { to: '/apps', label: 'All Apps', icon: StackIcon, end: false },
];

export function Layout({
  children,
  sseConnected,
}: {
  children: ReactNode;
  sseConnected: boolean;
}) {
  const location = useLocation();
  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-2 border-r border-white/5 px-4 py-6 md:flex">
        <div className="mb-6 flex items-center gap-3 px-2">
          <div className="animate-float grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-lg shadow-fuchsia-500/30">
            <PulseIcon />
          </div>
          <div>
            <p className="text-base font-bold leading-none text-gradient">PulseDeck</p>
            <p className="mt-1 text-xs text-slate-400">Uptime Monitor</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded-xl border border-white/10 bg-gradient-to-r from-violet-500/20 to-cyan-400/10"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <Icon />
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${sseConnected ? 'bg-emerald-400' : 'bg-slate-500'} ${
              sseConnected ? 'animate-pulse' : ''
            }`}
          />
          <span className="text-slate-400">
            {sseConnected ? 'Live feed connected' : 'Live feed offline'}
          </span>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex items-center justify-between border-b border-white/5 px-5 py-4 md:hidden">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-cyan-400">
              <PulseIcon />
            </div>
            <span className="font-bold text-gradient">PulseDeck</span>
          </div>
          <div className="flex gap-3 text-sm">
            {nav.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  isActive ? 'text-white' : 'text-slate-400'
                }
              >
                {label}
              </NavLink>
            ))}
          </div>
        </header>

        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="mx-auto w-full max-w-7xl flex-1 px-5 py-7 md:px-8 md:py-9"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}

function PulseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M2 12h4l2-6 4 12 2-6h6"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function GridIcon() {
  return (
    <svg className="relative h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function StackIcon() {
  return (
    <svg className="relative h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3l9 5-9 5-9-5 9-5z" strokeLinejoin="round" />
      <path d="M3 12l9 5 9-5" strokeLinejoin="round" />
      <path d="M3 16l9 5 9-5" strokeLinejoin="round" />
    </svg>
  );
}
