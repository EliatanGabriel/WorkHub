import { NextResponse } from "next/server";
import { getAutomationSettings, isAutomationSchedulerEnabled, runDueAutomations } from "@/modules/automations/service";
import { cronAuthErrorResponse, verifyCronSecret } from "@/lib/security/cron-auth";

async function run(request: Request) {
  const auth = await verifyCronSecret(request.headers);
  if (auth !== "ok") return cronAuthErrorResponse(auth);
  try {
    const settings = await getAutomationSettings();
    if (!settings.canRunInServerlessCron) {
      return NextResponse.json({ ok: true, skipped: true, reason: "Execução via cron desativada nas configurações" });
    }
    const enabled = await isAutomationSchedulerEnabled();
    if (!enabled) {
      return NextResponse.json({ ok: true, skipped: true, reason: "Automações desativadas nas configurações" });
    }
    const outcomes = await runDueAutomations("SCHEDULE");
    return NextResponse.json({
      ok: true,
      ran: outcomes.length,
      results: outcomes.map((outcome) => ({ runId: outcome.runId, status: outcome.status, message: outcome.message, skipped: outcome.skipped })),
    });
  } catch (error) {
    console.error("[cron/automations] falha ao executar automações", error);
    return NextResponse.json({ error: "Falha ao executar automações" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
