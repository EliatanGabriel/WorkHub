export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { ensureDbReady } = await import("./lib/db/client");
    await ensureDbReady();
  } catch (err) {
    console.warn("[instrumentation] database initialization failed; continuing startup", err instanceof Error ? err.message : String(err));
  }
}
