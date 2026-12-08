import { processCalendarReminders } from "./reminders";

type SchedulerState = { timer: ReturnType<typeof setInterval> };
const globalForCalendar = globalThis as typeof globalThis & { __workhubCalendarReminderScheduler?: SchedulerState };

export function startCalendarReminderScheduler(intervalMs = 60_000): boolean {
  if (globalForCalendar.__workhubCalendarReminderScheduler) return false;
  const run = () => { void processCalendarReminders().catch((err) => console.warn("[calendar] reminder scheduler failed", err instanceof Error ? err.message : String(err))); };
  run(); const timer = setInterval(run, intervalMs); if (typeof timer !== "number") timer.unref?.(); globalForCalendar.__workhubCalendarReminderScheduler = { timer }; return true;
}
export function stopCalendarReminderScheduler(): void { const state = globalForCalendar.__workhubCalendarReminderScheduler; if (!state) return; clearInterval(state.timer); delete globalForCalendar.__workhubCalendarReminderScheduler; }
