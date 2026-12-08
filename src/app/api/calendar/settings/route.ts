import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { getCalendarSettings, saveCalendarSettings } from "@/modules/calendar/settings";
import type { CalendarSettings } from "@/modules/calendar/types";

export async function GET() { await assertAccess(); try { return NextResponse.json({ settings: await getCalendarSettings() }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao carregar configurações" }, { status: 400 }); } }
export async function PATCH(req: NextRequest) { await assertAccess(); try { const body = await req.json() as Partial<CalendarSettings>; return NextResponse.json({ settings: await saveCalendarSettings(body) }); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao salvar configurações" }, { status: 400 }); } }
