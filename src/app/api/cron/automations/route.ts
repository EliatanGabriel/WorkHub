import { NextResponse } from "next/server";
import { getAutomationSettings, isAutomationSchedulerEnabled, runDueAutomations } from "@/modules/automations/service";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.match(/^Bearer\s+(.+)$/i)?.[1];
  const query = new URL(request.url).searchParams.get("secret");
  return bearer === secret || query === secret;
}

async function run(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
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
    return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao executar automações" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
