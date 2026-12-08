import { NextResponse } from "next/server";
import { processCalendarReminders } from "@/modules/calendar/reminders";

function authorized(request: Request) { const secret = process.env.CRON_SECRET; if (!secret) return true; const header = request.headers.get("authorization") ?? ""; const bearer = header.match(/^Bearer\s+(.+)$/i)?.[1]; const query = new URL(request.url).searchParams.get("secret"); return bearer === secret || query === secret; }
async function run(request: Request) { if (!authorized(request)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 }); try { return NextResponse.json({ ok: true, ...(await processCalendarReminders()) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao processar lembretes" }, { status: 500 }); } }
export async function GET(request: Request) { return run(request); }
export async function POST(request: Request) { return run(request); }
