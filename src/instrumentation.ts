export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { getMissingProductionSecrets } = await import("./lib/env");
    const missing = getMissingProductionSecrets();
    if (missing.length > 0) {
      console.error(`[instrumentation] Configuração de segurança incompleta em produção — faltam: ${missing.join(", ")}. Rotas protegidas responderão 503 até que sejam definidas.`);
    }
  } catch (err) {
    console.warn("[instrumentation] env validation failed", err instanceof Error ? err.message : String(err));
  }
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
