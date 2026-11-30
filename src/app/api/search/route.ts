import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { globalSearch } from "@/modules/search/service";

export async function GET(req: NextRequest) {
  await assertAccess();
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? 8);
  if (!q.trim()) return NextResponse.json({ groups: [] });
  try {
    const groups = await globalSearch(q, Number.isFinite(limit) ? limit : 8);
    return NextResponse.json({ groups }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Consulta inválida" }, { status: 400 });
  }
}
