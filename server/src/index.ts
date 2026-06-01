import dns from 'node:dns';
// Prefer IPv4 — avoids ENETUNREACH against Gmail SMTP on IPv6-flaky hosts.
// dns.setDefaultResultOrder('ipv4first');
dns.setServers(["8.8.8.8", "8.8.4.4"]); // breaks Docker DNS — Docker has its own resolver

import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { connectDb } from './db.js';
import { appsRouter } from './routes/apps.js';
import { statsRouter } from './routes/stats.js';
import { tickRouter } from './routes/tick.js';
import { verifyMailer } from './services/mailer.js';
import { startInternalScheduler } from './scheduler.js';
import { addClient, removeClient, clientCount } from './events.js';

const app = express();

app.use(
  cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
  }),
);
app.use(express.json());

app.get('/', (_req, res) => {
  res.json({ service: 'uptime-monitor', status: 'ok', sseClients: clientCount() });
});
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// SSE live feed for real-time heartbeat on the frontend.
app.get('/api/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write(`event: connected\ndata: {"ok":true}\n\n`);
  addClient(res);

  // Heartbeat comment keeps proxies from closing the idle connection.
  const keepAlive = setInterval(() => res.write(': ping\n\n'), 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    removeClient(res);
  });
});

app.use('/api', appsRouter);
app.use('/api', statsRouter);
app.use('/api', tickRouter);

async function start() {
  await connectDb();
  verifyMailer();
  if (config.internalCron) startInternalScheduler();
  app.listen(config.port, () => {
    console.log(`[server] listening on :${config.port}`);
  });
}

start().catch((err) => {
  console.error('[server] failed to start:', err);
  process.exit(1);
});
