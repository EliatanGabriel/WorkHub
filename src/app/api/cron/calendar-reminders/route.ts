import { NextResponse } from "next/server";
import { processCalendarReminders } from "@/modules/calendar/reminders";
import { cronAuthErrorResponse, verifyCronSecret } from "@/lib/security/cron-auth";

async function run(request: Request) {
  const auth = await verifyCronSecret(request.headers);
  if (auth !== "ok") return cronAuthErrorResponse(auth);
  try {
    return NextResponse.json({ ok: true, ...(await processCalendarReminders()) });
  } catch (error) {
    console.error("[cron/calendar-reminders] falha ao processar lembretes", error);
    return NextResponse.json({ error: "Falha ao processar lembretes" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
