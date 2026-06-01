import 'dotenv/config';

function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  port: num(process.env.PORT, 4000),
  mongoUri: process.env.MONGODB_URI ?? '',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  cronSecret: process.env.CRON_SECRET ?? '',
  alertEmail: process.env.ALERT_EMAIL ?? '',
  // How many consecutive failed checks before we call an app "down" + alert.
  failureThreshold: num(process.env.FAILURE_THRESHOLD, 2),
  // Per-check network timeout (ms).
  checkTimeoutMs: num(process.env.CHECK_TIMEOUT_MS, 15000),
  // Run an in-process scheduler (every 60s) so checks fire without an external cron.
  // Default ON — keeps the countdown live in dev and on Render while the dyno is awake.
  // The external cron is still what WAKES a sleeping free Render dyno.
  internalCron: (process.env.INTERNAL_CRON ?? 'true') !== 'false',
  smtp: {
    host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
    port: num(process.env.SMTP_PORT, 465),
    // Prefer your existing Google env vars; fall back to generic SMTP_* names.
    user: process.env.GOOGLE_USER_EMAIL ?? process.env.SMTP_USER ?? '',
    pass: process.env.GOOGLE_APP_PASSWORD ?? process.env.SMTP_PASS ?? '',
    from:
      process.env.SMTP_FROM ??
      process.env.GOOGLE_USER_EMAIL ??
      process.env.SMTP_USER ??
      'no-reply@uptime.local',
  },
};

export const smtpConfigured = Boolean(
  config.smtp.host && config.smtp.user && config.smtp.pass,
);
