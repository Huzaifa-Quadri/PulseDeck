import { statusMeta } from '../lib/format';

export function StatusPill({ status, pulse = false }: { status: string; pulse?: boolean }) {
  const meta = statusMeta[status] ?? statusMeta.unknown;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-xs font-medium ${meta.bg} ${meta.color}`}
    >
      <span className="relative flex h-2 w-2">
        {pulse && status === 'up' && (
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${meta.dot} opacity-60`} />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${meta.dot}`} />
      </span>
      {meta.label}
    </span>
  );
}
