import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { App, type AppDoc } from '../models/App.js';
import { Check } from '../models/Check.js';
import { checkApp } from '../services/checker.js';

export const appsRouter = Router();

const createSchema = z.object({
  name: z.string().trim().min(1, 'name is required'),
  url: z.string().trim().url('url must be a valid URL'),
  healthPath: z.string().trim().optional(),
  interval: z.number().int().min(1).max(30).optional(),
  alertEmail: z.string().trim().email().or(z.literal('')).optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  url: z.string().trim().url().optional(),
  healthPath: z.string().trim().optional(),
  interval: z.number().int().min(1).max(30).optional(),
  alertEmail: z.string().trim().email().or(z.literal('')).optional(),
  paused: z.boolean().optional(),
});

function isValidId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

// GET /api/apps?status=up|down|paused
appsRouter.get('/apps', async (req, res) => {
  const { status } = req.query;
  const filter: Record<string, unknown> = {};
  if (status === 'paused') filter.paused = true;
  else if (status === 'up' || status === 'down') {
    filter.status = status;
    filter.paused = false;
  }
  const apps = await App.find(filter).sort({ createdAt: -1 }).lean();
  res.json(apps);
});

// GET /api/apps/:id
appsRouter.get('/apps/:id', async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const app = await App.findById(req.params.id).lean();
  if (!app) return res.status(404).json({ error: 'not found' });
  res.json(app);
});

// POST /api/apps
appsRouter.post('/apps', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'invalid input' });
  }
  const data = parsed.data;
  const app = await App.create({
    name: data.name,
    url: data.url,
    healthPath: data.healthPath?.trim() || '/health',
    interval: data.interval ?? 5,
    alertEmail: data.alertEmail ?? '',
  });
  // Fire an immediate first check so the card isn't "unknown" for 5 minutes.
  checkApp(app as AppDoc).catch(() => {});
  res.status(201).json(app);
});

// PATCH /api/apps/:id  (edit / pause-resume)
appsRouter.patch('/apps/:id', async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'invalid input' });
  }
  const app = await App.findByIdAndUpdate(req.params.id, parsed.data, { new: true });
  if (!app) return res.status(404).json({ error: 'not found' });
  res.json(app);
});

// DELETE /api/apps/:id
appsRouter.delete('/apps/:id', async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const app = await App.findByIdAndDelete(req.params.id);
  if (!app) return res.status(404).json({ error: 'not found' });
  await Check.deleteMany({ appId: app._id });
  res.json({ ok: true });
});

// POST /api/apps/:id/check  (manual immediate ping)
appsRouter.post('/apps/:id/check', async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const app = await App.findById(req.params.id);
  if (!app) return res.status(404).json({ error: 'not found' });
  const result = await checkApp(app as AppDoc);
  const updated = await App.findById(req.params.id).lean();
  res.json({ result, app: updated });
});

// GET /api/apps/:id/history?range=24h|7d|30d
appsRouter.get('/apps/:id/history', async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const range = String(req.query.range ?? '24h');
  const hours = range === '7d' ? 24 * 7 : range === '30d' ? 24 * 30 : 24;
  const since = new Date(Date.now() - hours * 3600 * 1000);
  const checks = await Check.find({ appId: req.params.id, timestamp: { $gte: since } })
    .sort({ timestamp: 1 })
    .lean();
  res.json(checks);
});
