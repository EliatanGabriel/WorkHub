import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { searchCalendarEvents } from "@/modules/calendar/service";

export async function GET(req: NextRequest) { await assertAccess(); try { const q = req.nextUrl.searchParams.get("q") ?? req.nextUrl.searchParams.get("query") ?? ""; const fromParam = req.nextUrl.searchParams.get("from"); const toParam = req.nextUrl.searchParams.get("to"); const from = fromParam ? new Date(fromParam) : undefined; const to = toParam ? new Date(toParam) : undefined; const events = await searchCalendarEvents(q, { from: from && !Number.isNaN(from.getTime()) ? from : undefined, to: to && !Number.isNaN(to.getTime()) ? to : undefined }); return NextResponse.json({ events }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha na pesquisa" }, { status: 400 }); } }
