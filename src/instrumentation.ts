export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { ensureDbReady } = await import("./lib/db/client");
    await ensureDbReady();
  } catch (err) {
    console.warn("[instrumentation] database initialization failed; continuing startup", err instanceof Error ? err.message : String(err));
  }
  try {
    const { startCalendarReminderScheduler } = await import("./modules/calendar/reminder-scheduler");
    startCalendarReminderScheduler();
  } catch (err) {
    console.warn("[instrumentation] calendar reminder scheduler failed; continuing startup", err instanceof Error ? err.message : String(err));
  }
  try {
    const [{ isAutomationSchedulerEnabled }, { startAutomationScheduler }] = await Promise.all([
      import("./modules/automations/service"),
      import("./modules/automations/scheduler"),
    ]);
    const enabled = await isAutomationSchedulerEnabled();
    if (!enabled) return;
    startAutomationScheduler(true);
  } catch (err) {
    console.warn("[instrumentation] automation scheduler failed; continuing startup", err instanceof Error ? err.message : String(err));
  }
}
