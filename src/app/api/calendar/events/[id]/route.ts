import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { deleteCalendarEvent, getCalendarEventById, moveCalendarEvent, updateCalendarEvent } from "@/modules/calendar/service";
import type { CalendarEventInput, RecurrenceScope } from "@/modules/calendar/types";

function error(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }
function scope(value: unknown): RecurrenceScope { return value === "THIS" || value === "FOLLOWING" || value === "ALL" ? value : "ALL"; }

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) { await assertAccess(); try { const { id } = await ctx.params; const event = await getCalendarEventById(id); if (!event) return error("Evento não encontrado", 404); return NextResponse.json({ event }); } catch (e) { return error(e instanceof Error ? e.message : "Falha ao carregar evento"); } }

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await assertAccess(); try { const { id } = await ctx.params; const body = await req.json() as Partial<CalendarEventInput> & { scope?: RecurrenceScope; originalStartAt?: string | null; originalEndAt?: string | null; action?: "update" | "move" | "resize"; startAt?: string; endAt?: string | null }; const recurrenceScope = scope(body.scope); if (body.action === "move" || body.action === "resize") { const resultId = await moveCalendarEvent(id, { startAt: body.startAt ?? new Date().toISOString(), endAt: body.endAt ?? null, originalStartAt: body.originalStartAt, originalEndAt: body.originalEndAt, scope: recurrenceScope }); return NextResponse.json({ id: resultId }); } const resultId = await updateCalendarEvent(id, body as CalendarEventInput, { scope: recurrenceScope, originalStartAt: body.originalStartAt, originalEndAt: body.originalEndAt }); const event = await getCalendarEventById(resultId); return NextResponse.json({ event, id: resultId }); } catch (e) { return error(e instanceof Error ? e.message : "Falha ao atualizar evento"); }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) { await assertAccess(); try { const { id } = await ctx.params; const sp = req.nextUrl.searchParams; await deleteCalendarEvent(id, { scope: scope(sp.get("scope")), originalStartAt: sp.get("originalStartAt") }); return NextResponse.json({ ok: true }); } catch (e) { return error(e instanceof Error ? e.message : "Falha ao excluir evento"); } }
