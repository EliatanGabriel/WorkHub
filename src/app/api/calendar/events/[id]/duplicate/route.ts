import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { duplicateCalendarEvent, getCalendarEventById } from "@/modules/calendar/service";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) { await assertAccess(); try { const { id } = await ctx.params; const body = await req.json().catch(() => ({})) as { originalStartAt?: string }; const newId = await duplicateCalendarEvent(id, body.originalStartAt); const event = await getCalendarEventById(newId); return NextResponse.json({ event, id: newId }, { status: 201 }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao duplicar evento" }, { status: 400 }); } }
