import { App, type AppDoc } from '../models/App.js';
import { Check } from '../models/Check.js';
import { config } from '../config.js';
import { sendStatusEmail } from './mailer.js';
import { broadcast } from '../events.js';

/** Build the full health URL from an app's base url + optional health path. */
export function buildHealthUrl(url: string, healthPath: string): string {
  const base = url.replace(/\/+$/, '');
  if (!healthPath || healthPath === '/') return base || url;
  const path = healthPath.startsWith('/') ? healthPath : `/${healthPath}`;
  return `${base}${path}`;
}

type PingResult = {
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  error: string | null;
};

async function ping(target: string): Promise<PingResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.checkTimeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(target, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'UptimeMonitor/1.0' },
    });
    const latencyMs = Date.now() - start;
    // 2xx/3xx => up. A 404 on a custom health path still means the server is awake,
    // but we treat <400 as healthy and 4xx/5xx as down so users see real signal.
    const ok = res.status < 400;
    return { ok, statusCode: res.status, latencyMs, error: ok ? null : `HTTP ${res.status}` };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const name = (err as Error).name;
    const msg = name === 'AbortError' ? 'Timeout' : (err as Error).message;
    return { ok: false, statusCode: null, latencyMs, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

/** Check a single app, persist the result, update status, alert on transitions. */
export async function checkApp(app: AppDoc): Promise<PingResult> {
  const target = buildHealthUrl(app.url, app.healthPath || '/health');
  const result = await ping(target);

  const prevStatus = app.status;
  const totalChecks = app.totalChecks + 1;
  const upChecks = app.upChecks + (result.ok ? 1 : 0);
  const consecutiveFailures = result.ok ? 0 : app.consecutiveFailures + 1;

  let nextStatus = prevStatus;
  if (result.ok) {
    nextStatus = 'up';
  } else if (consecutiveFailures >= config.failureThreshold) {
    nextStatus = 'down';
  }

  await Check.create({
    appId: app._id,
    ok: result.ok,
    statusCode: result.statusCode,
    latencyMs: result.latencyMs,
    error: result.error,
  });

  await App.updateOne(
    { _id: app._id },
    {
      $set: {
        status: nextStatus,
        lastCheckedAt: new Date(),
        lastStatusCode: result.statusCode,
        lastLatencyMs: result.latencyMs,
        lastError: result.error,
        uptimePct: Math.round((upChecks / totalChecks) * 1000) / 10,
        totalChecks,
        upChecks,
        consecutiveFailures,
      },
    },
  );

  // Real-time heartbeat for the frontend.
  broadcast('check', {
    appId: String(app._id),
    ok: result.ok,
    status: nextStatus,
    statusCode: result.statusCode,
    latencyMs: result.latencyMs,
    error: result.error,
    at: new Date().toISOString(),
  });

  // Alert only on state transitions to avoid spam.
  const recipient = app.alertEmail || config.alertEmail;
  const uptimePct = Math.round((upChecks / totalChecks) * 1000) / 10;
  if (prevStatus !== 'down' && nextStatus === 'down') {
    await sendStatusEmail({
      kind: 'down',
      to: recipient,
      appName: app.name,
      appUrl: target,
      statusCode: result.statusCode,
      error: result.error,
      latencyMs: result.latencyMs,
      uptimePct,
      consecutiveFailures,
    });
  } else if (prevStatus === 'down' && nextStatus === 'up') {
    await sendStatusEmail({
      kind: 'recovery',
      to: recipient,
      appName: app.name,
      appUrl: target,
      statusCode: result.statusCode,
      error: null,
      latencyMs: result.latencyMs,
      uptimePct,
    });
  }

  return result;
}

/** Run a check round: every active app whose interval has elapsed. */
export async function runDueChecks(): Promise<{ checked: number; due: number }> {
  const apps = await App.find({ paused: false });
  const now = Date.now();
  const due = apps.filter((app) => {
    if (!app.lastCheckedAt) return true;
    const elapsedMin = (now - new Date(app.lastCheckedAt).getTime()) / 60000;
    // Small grace so a 5-min app isn't skipped by a few seconds of tick jitter.
    return elapsedMin >= app.interval - 0.5;
  });

  await Promise.allSettled(due.map((app) => checkApp(app as AppDoc)));
  return { checked: due.length, due: due.length };
}
