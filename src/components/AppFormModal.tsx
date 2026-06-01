import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, type MonitoredApp } from '../lib/api';
import { useToast } from './Toast';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editing?: MonitoredApp | null;
}

export function AppFormModal({ open, onClose, onSaved, editing }: Props) {
  const { push } = useToast();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [healthPath, setHealthPath] = useState('');
  const [interval, setIntervalMin] = useState(5);
  const [alertEmail, setAlertEmail] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(editing?.name ?? '');
      setUrl(editing?.url ?? '');
      setHealthPath(editing?.healthPath && editing.healthPath !== '/health' ? editing.healthPath : '');
      setIntervalMin(editing?.interval ?? 5);
      setAlertEmail(editing?.alertEmail ?? '');
    }
  }, [open, editing]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !url.trim()) {
      push('Name and live URL are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        url: url.trim(),
        healthPath: healthPath.trim(),
        interval,
        alertEmail: alertEmail.trim(),
      };
      if (editing) {
        await api.updateApp(editing._id, payload);
        push('App updated', 'success');
      } else {
        await api.createApp(payload);
        push('App added — first check running', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      push((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 grid place-items-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.form
            onSubmit={submit}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="glass card-glow relative z-10 w-full max-w-lg rounded-2xl p-7"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold tracking-tight">
                {editing ? 'Edit app' : 'Add a new app'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="grid h-8 w-8 place-items-center rounded-lg text-lg text-slate-400 transition hover:bg-white/5 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-5">
              <Field label="Name">
                <input
                  className={inputCls}
                  placeholder="My Render API"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </Field>

              <Field label="Live URL">
                <input
                  className={inputCls}
                  placeholder="https://my-api.onrender.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </Field>

              <Field label="Health route" hint="optional — defaults to /health">
                <input
                  className={inputCls}
                  placeholder="/health"
                  value={healthPath}
                  onChange={(e) => setHealthPath(e.target.value)}
                />
              </Field>

              <Field label={`Check interval — every ${interval} min`}>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={interval}
                  onChange={(e) => setIntervalMin(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
                <div className="mt-1.5 flex justify-between text-xs text-slate-400">
                  <span>1 min</span>
                  <span>30 min</span>
                </div>
              </Field>

              <Field label="Alert email" hint="optional — falls back to server default">
                <input
                  className={inputCls}
                  placeholder="you@example.com"
                  value={alertEmail}
                  onChange={(e) => setAlertEmail(e.target.value)}
                />
              </Field>
            </div>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-5 py-2.5 text-[15px] font-medium text-slate-300 transition hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 py-2.5 text-[15px] font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition hover:brightness-110 disabled:opacity-60"
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add app'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const inputCls =
  'w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[15px] text-white placeholder:text-slate-500 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.05] focus:ring-2 focus:ring-violet-500/20';

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-sm font-semibold text-slate-100">{label}</span>
        {hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}
      </div>
      {children}
    </label>
  );
}
