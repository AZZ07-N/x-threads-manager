import { prisma } from "@/lib/db";
import { postThread } from "@/lib/x/post-thread";
import { refreshDueMetrics } from "@/lib/x/fetch-metrics";
import { processDueAutoDms } from "@/lib/x/auto-dm";
import { createDiscoverDrafts } from "@/lib/discover/pipeline";

// In-process background worker. Hosted inside the Next.js server via
// instrumentation.ts (register), so it shares the same SQLite connection.
//
// SQLite is single-writer; to stay safe we run exactly ONE interval per server
// process and never overlap ticks. Threads are claimed with a conditional
// UPDATE (status scheduled -> posting) so even if two ticks somehow raced, only
// one would win the row.

const POST_TICK_MS = 30_000; // how often to look for due threads
const METRICS_TICK_MS = 5 * 60_000; // how often to refresh posted-thread metrics
const DM_TICK_MS = 60_000; // how often to scan replies and run auto-DM funnels
const DISCOVER_TICK_MS = 24 * 60 * 60_000; // daily

type SchedulerState = {
  postTimer?: ReturnType<typeof setInterval>;
  metricsTimer?: ReturnType<typeof setInterval>;
  dmTimer?: ReturnType<typeof setInterval>;
  discoverTimer?: ReturnType<typeof setInterval>;
  posting: boolean;
  refreshing: boolean;
  processingDms: boolean;
  discoveringTrends: boolean;
};

// Survive dev hot-reloads: keep a single state object on globalThis so we never
// stack up multiple intervals.
const globalForScheduler = globalThis as unknown as {
  __scheduler?: SchedulerState;
};

/** Find due scheduled threads, claim each, and post it. */
async function postDueThreads(state: SchedulerState): Promise<void> {
  if (state.posting) return; // don't overlap with a slow previous tick
  state.posting = true;
  try {
    const due = await prisma.thread.findMany({
      where: { status: "scheduled", scheduledAt: { lte: new Date() } },
      select: { id: true },
      orderBy: { scheduledAt: "asc" },
    });

    for (const { id } of due) {
      // Atomically claim the row; skip if something else already took it.
      const claim = await prisma.thread.updateMany({
        where: { id, status: "scheduled" },
        data: { status: "posting" },
      });
      if (claim.count !== 1) continue;

      try {
        await postThread(id);
        console.log(`[scheduler] posted thread ${id}`);
      } catch (err) {
        // postThread already marked the thread failed; just log here.
        console.error(`[scheduler] failed to post thread ${id}:`, err);
      }
    }
  } catch (err) {
    console.error("[scheduler] post tick error:", err);
  } finally {
    state.posting = false;
  }
}

async function refreshMetrics(state: SchedulerState): Promise<void> {
  if (state.refreshing) return;
  state.refreshing = true;
  try {
    const count = await refreshDueMetrics();
    if (count > 0) console.log(`[scheduler] refreshed metrics for ${count} thread(s)`);
  } catch (err) {
    console.error("[scheduler] metrics tick error:", err);
  } finally {
    state.refreshing = false;
  }
}

async function processAutoDms(state: SchedulerState): Promise<void> {
  if (state.processingDms) return;
  state.processingDms = true;
  try {
    const count = await processDueAutoDms();
    if (count > 0) console.log(`[scheduler] ran auto-DM for ${count} rule(s)`);
  } catch (err) {
    console.error("[scheduler] auto-dm tick error:", err);
  } finally {
    state.processingDms = false;
  }
}

async function scanDiscover(state: SchedulerState): Promise<void> {
  if (state.discoveringTrends) return;
  state.discoveringTrends = true;
  try {
    const count = await createDiscoverDrafts();
    if (count > 0) console.log(`[scheduler] discover: created ${count} draft(s)`);
  } catch (err) {
    console.error("[scheduler] discover tick error:", err);
  } finally {
    state.discoveringTrends = false;
  }
}

/**
 * Start the background worker. Idempotent: a second call (e.g. after a hot
 * reload) clears the previous intervals first so only one runs.
 */
export function startScheduler(): void {
  const existing = globalForScheduler.__scheduler;
  if (existing) {
    if (existing.postTimer) clearInterval(existing.postTimer);
    if (existing.metricsTimer) clearInterval(existing.metricsTimer);
    if (existing.dmTimer) clearInterval(existing.dmTimer);
    if (existing.discoverTimer) clearInterval(existing.discoverTimer);
  }

  const state: SchedulerState = {
    posting: false,
    refreshing: false,
    processingDms: false,
    discoveringTrends: false,
  };
  globalForScheduler.__scheduler = state;

  // Run once on boot so a thread whose time passed while the server was down
  // posts promptly, then settle into the polling cadence.
  void postDueThreads(state);
  void refreshMetrics(state);
  void processAutoDms(state);

  state.postTimer = setInterval(() => void postDueThreads(state), POST_TICK_MS);
  state.metricsTimer = setInterval(
    () => void refreshMetrics(state),
    METRICS_TICK_MS,
  );
  state.dmTimer = setInterval(() => void processAutoDms(state), DM_TICK_MS);

  // No boot run: a discover scan on boot would create drafts on every restart.
  state.discoverTimer = setInterval(() => void scanDiscover(state), DISCOVER_TICK_MS);

  // Don't keep the process alive solely for these timers.
  state.postTimer.unref?.();
  state.metricsTimer.unref?.();
  state.dmTimer.unref?.();
  state.discoverTimer.unref?.();

  console.log(
    "[scheduler] started (post every 30s, metrics every 5m, auto-DM every 60s, discover daily)",
  );
}
