import { Router } from 'express';
import { config } from '../config.js';
import { runDueChecks } from '../services/checker.js';

export const tickRouter = Router();

// Called by the external cron (cron-job.org) every ~5 min. This both wakes the
// Render service and drives the schedule. Protected by an optional shared secret.
tickRouter.post('/tick', async (req, res) => {
  if (config.cronSecret) {
    const provided = req.header('x-cron-secret');
    if (provided !== config.cronSecret) {
      return res.status(401).json({ error: 'invalid cron secret' });
    }
  }
  try {
    const result = await runDueChecks();
    res.json({ ok: true, ...result, at: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: (err as Error).message });
  }
});
