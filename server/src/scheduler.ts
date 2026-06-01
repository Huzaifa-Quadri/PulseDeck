import { runDueChecks } from './services/checker.js';

let running = false;
let timer: NodeJS.Timeout | null = null;

// Runs a check round every 60s in-process. Guards against overlap if a round
// takes longer than the interval. Only checks apps whose interval has elapsed,
// so this respects each app's 1-30 min setting just like the external cron.
export function startInternalScheduler(intervalMs = 60_000): void {
  if (timer) return;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const { checked } = await runDueChecks();
      if (checked > 0) console.log(`[scheduler] ran ${checked} due check(s)`);
    } catch (err) {
      console.error('[scheduler] error:', (err as Error).message);
    } finally {
      running = false;
    }
  };
  timer = setInterval(run, intervalMs);
  console.log(`[scheduler] internal scheduler on — every ${intervalMs / 1000}s`);
  // Kick once shortly after boot so the first round doesn't wait a full minute.
  setTimeout(run, 3000);
}
