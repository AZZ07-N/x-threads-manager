// Boots the in-process background scheduler when the Next.js server starts.
// `register` runs once per server instance, before requests are served.
// We only start the worker in the Node.js runtime (it needs SQLite / timers),
// never on the Edge runtime or during the build.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startScheduler } = await import("@/lib/scheduler");
    startScheduler();
  }
}
