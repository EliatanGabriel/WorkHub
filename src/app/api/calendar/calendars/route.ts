import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { createCalendarCalendar, listCalendarCalendars } from "@/modules/calendar/service";

export async function GET() { await assertAccess(); try { return NextResponse.json({ calendars: await listCalendarCalendars() }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao carregar calendários" }, { status: 400 }); } }
export async function POST(req: NextRequest) { await assertAccess(); try { const body = await req.json() as { name?: string; color?: string }; const id = await createCalendarCalendar({ name: body.name ?? "", color: body.color }); return NextResponse.json({ id }, { status: 201 }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao criar calendário" }, { status: 400 }); } }
