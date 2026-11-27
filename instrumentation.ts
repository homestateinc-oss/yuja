// Next.js startup hook: starts the background refresh scheduler when
// ENABLE_SCHEDULER=1. Each tick runs only sources whose refresh interval has
// elapsed (see lib/sources.ts), so providers are never polled faster than allowed.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startScheduler } = await import("./lib/scheduler");
    startScheduler();
  }
}
