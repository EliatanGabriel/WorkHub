import { runDueAutomations } from "./service";

type SchedulerState = { timer: ReturnType<typeof setInterval> };

const globalForScheduler = globalThis as typeof globalThis & {
  __workhubAutomationScheduler?: SchedulerState;
};

function isSchedulerEnabled(): boolean {
  const value = (process.env.WORKHUB_AUTOMATIONS_ENABLED ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

function schedulerIntervalMs(): number {
  const parsed = Number(process.env.WORKHUB_AUTOMATIONS_INTERVAL_MS ?? 60_000);
  return Number.isFinite(parsed) && parsed > 0 ? Math.max(Math.floor(parsed), 1_000) : 60_000;
}

export function startAutomationScheduler(forceEnabled = false): boolean {
  if (globalForScheduler.__workhubAutomationScheduler || (!forceEnabled && !isSchedulerEnabled())) return false;
  const timer = setInterval(() => {
    void runDueAutomations("SCHEDULE").catch((err) => {
      console.warn("[automations] scheduled run failed", err instanceof Error ? err.message : String(err));
    });
  }, schedulerIntervalMs());
  if (typeof timer !== "number") timer.unref?.();
  globalForScheduler.__workhubAutomationScheduler = { timer };
  return true;
}

export function stopAutomationScheduler(): void {
  const state = globalForScheduler.__workhubAutomationScheduler;
  if (!state) return;
  clearInterval(state.timer);
  delete globalForScheduler.__workhubAutomationScheduler;
}
