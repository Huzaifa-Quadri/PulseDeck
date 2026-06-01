import { Router } from 'express';
import { App } from '../models/App.js';
import { Check } from '../models/Check.js';

export const statsRouter = Router();

// GET /api/stats — dashboard aggregates.
statsRouter.get('/stats', async (_req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [total, up, down, paused, apps, callsToday] = await Promise.all([
    App.countDocuments({}),
    App.countDocuments({ status: 'up', paused: false }),
    App.countDocuments({ status: 'down', paused: false }),
    App.countDocuments({ paused: true }),
    App.find({}, 'uptimePct lastLatencyMs').lean(),
    Check.countDocuments({ timestamp: { $gte: startOfDay } }),
  ]);

  const avgUptime = apps.length
    ? Math.round((apps.reduce((s, a) => s + (a.uptimePct ?? 100), 0) / apps.length) * 10) / 10
    : 100;

  const latencies = apps.map((a) => a.lastLatencyMs).filter((n): n is number => typeof n === 'number');
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((s, n) => s + n, 0) / latencies.length)
    : 0;

  res.json({ total, up, down, paused, avgUptime, avgLatency, callsToday });
});

// GET /api/stats/timeline?hours=24 — aggregate ok/total per hour across all apps.
statsRouter.get('/stats/timeline', async (req, res) => {
  const hours = Math.min(Number(req.query.hours) || 24, 24 * 30);
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const rows = await Check.aggregate([
    { $match: { timestamp: { $gte: since } } },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%dT%H:00:00Z', date: '$timestamp' },
        },
        total: { $sum: 1 },
        up: { $sum: { $cond: ['$ok', 1, 0] } },
        avgLatency: { $avg: '$latencyMs' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const timeline = rows.map((r) => ({
    bucket: r._id,
    uptimePct: r.total ? Math.round((r.up / r.total) * 1000) / 10 : 100,
    avgLatency: Math.round(r.avgLatency ?? 0),
    total: r.total,
  }));
  res.json(timeline);
});
