import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { createCalendarEvent, listCalendarEvents, searchCalendarEvents } from "@/modules/calendar/service";
import type { CalendarEventInput } from "@/modules/calendar/types";

function dateParam(value: string | null, fallback: Date): Date { if (!value) return fallback; const d = new Date(value); return Number.isNaN(d.getTime()) ? fallback : d; }
function error(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }

export async function GET(req: NextRequest) {
  await assertAccess(); const sp = req.nextUrl.searchParams; const from = dateParam(sp.get("from"), new Date(0)); const to = dateParam(sp.get("to"), new Date(Date.now() + 366 * 86_400_000)); const calendarIds = (sp.get("calendarIds") ?? sp.get("calendarIds[]") ?? "").split(",").map((x) => x.trim()).filter(Boolean); const q = sp.get("q")?.trim() ?? ""; try { const events = q ? await searchCalendarEvents(q, { from, to, calendarIds }) : await listCalendarEvents({ from, to, calendarIds, projectId: sp.get("projectId") ?? undefined, q }); return NextResponse.json({ events }, { headers: { "Cache-Control": "private, no-store" } }); } catch (e) { return error(e instanceof Error ? e.message : "Falha ao carregar eventos"); }
}

export async function POST(req: NextRequest) { await assertAccess(); try { const body = await req.json() as CalendarEventInput; const id = await createCalendarEvent(body); const event = await import("@/modules/calendar/service").then((m) => m.getCalendarEventById(id)); return NextResponse.json({ event, id }, { status: 201 }); } catch (e) { return error(e instanceof Error ? e.message : "Falha ao criar evento"); } }
