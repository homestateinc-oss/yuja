import { isRunning, runIngest } from "./ingest/run";

let started = false;
export function startScheduler() {
  if (started || process.env.ENABLE_SCHEDULER !== "1") return;
  started = true;
  const tickMin = Number(process.env.SCHEDULER_TICK_MINUTES || 15);
  const tick = async () => {
    if (isRunning()) return;
    try { await runIngest({ log: (s) => console.log(`[scheduler] ${s}`) }); }
    catch (e) { console.error("[scheduler]", e); }
  };
  setTimeout(tick, 30_000);
  setInterval(tick, tickMin * 60_000);
  console.log(`[scheduler] enabled, tick every ${tickMin} min`);
}
