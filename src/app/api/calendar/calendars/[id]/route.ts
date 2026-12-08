import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { deleteCalendarCalendar, updateCalendarCalendar } from "@/modules/calendar/service";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) { await assertAccess(); try { const { id } = await ctx.params; const body = await req.json() as { name?: string; color?: string; visible?: boolean }; await updateCalendarCalendar(id, body); return NextResponse.json({ ok: true }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao atualizar calendário" }, { status: 400 }); } }
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) { await assertAccess(); try { const { id } = await ctx.params; await deleteCalendarCalendar(id); return NextResponse.json({ ok: true }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao excluir calendário" }, { status: 400 }); } }
