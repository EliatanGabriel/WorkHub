export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { ensureDbReady } = await import("./lib/db/client");
    await ensureDbReady();
  } catch (err) {
    console.warn("[instrumentation] database initialization failed; continuing startup", err instanceof Error ? err.message : String(err));
  }
  const automationFlag = (process.env.WORKHUB_AUTOMATIONS_ENABLED ?? "").trim().toLowerCase();
  if (!["1", "true", "yes"].includes(automationFlag)) return;
  try {
    const { startAutomationScheduler } = await import("./modules/automations/scheduler");
    startAutomationScheduler();
  } catch (err) {
    console.warn("[instrumentation] automation scheduler failed; continuing startup", err instanceof Error ? err.message : String(err));
  }
}
