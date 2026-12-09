import { NextResponse } from "next/server";
import { materializeRecurringTransactions } from "@/modules/finance/recurrence";

function authorized(request: Request): boolean { const secret = process.env.CRON_SECRET; if (!secret) return true; const header = request.headers.get("authorization") ?? ""; const bearer = header.match(/^Bearer\s+(.+)$/i)?.[1]; const query = new URL(request.url).searchParams.get("secret"); return bearer === secret || query === secret; }
async function run(request: Request): Promise<NextResponse> { if (!authorized(request)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 }); try { return NextResponse.json({ ok: true, ...(await materializeRecurringTransactions()) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao materializar recorrências" }, { status: 500 }); } }
export async function GET(request: Request): Promise<NextResponse> { return run(request); }
export async function POST(request: Request): Promise<NextResponse> { return run(request); }
