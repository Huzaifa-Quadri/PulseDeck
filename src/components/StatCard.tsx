import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';

function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  const ref = useRef(0);
  useEffect(() => {
    const from = ref.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (target - from) * eased;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(tick);
      else ref.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

interface Props {
  label: string;
  value: number;
  suffix?: string;
  decimals?: number;
  accent: string; // tailwind gradient classes e.g. 'from-violet-500 to-fuchsia-500'
  icon: ReactNode;
  delay?: number;
}

export function StatCard({ label, value, suffix = '', decimals = 0, accent, icon, delay = 0 }: Props) {
  const animated = useCountUp(value);
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: 'easeOut' }}
      className="glass card-glow relative overflow-hidden rounded-2xl p-5"
    >
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br ${accent} opacity-20 blur-2xl`} />
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${accent} text-white shadow-lg`}>
          {icon}
        </span>
      </div>
      <p className="mt-4 text-3xl font-bold tabular-nums text-white">
        {animated.toFixed(decimals)}
        <span className="ml-0.5 text-lg text-slate-400">{suffix}</span>
      </p>
    </motion.div>
  );
}
