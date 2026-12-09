import { NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { renderFinanceReportCsv } from "@/modules/finance/export";
import { materializeRecurringTransactions } from "@/modules/finance/recurrence";
import { getFinanceReport, type FinanceReportFilters } from "@/modules/finance/service";
import { todayKey } from "@/modules/personal/service";

export async function GET(request: Request): Promise<NextResponse> {
  await assertAccess();
  const url = new URL(request.url); const key = todayKey(); const from = url.searchParams.get("from") ?? `${key.slice(0, 7)}-01`; const to = url.searchParams.get("to") ?? key;
  const filters: FinanceReportFilters = { type: url.searchParams.get("type") ?? undefined, categoryId: url.searchParams.get("categoryId") ?? undefined, subcategoryId: url.searchParams.get("subcategoryId") ?? undefined, accountId: url.searchParams.get("accountId") ?? undefined, status: url.searchParams.get("status") ?? undefined, q: url.searchParams.get("q") ?? undefined };
  try {
    await materializeRecurringTransactions(); const report = await getFinanceReport(from, to, filters); const csv = renderFinanceReportCsv(report.transactions); const filename = `financas-${from}-${to}.csv`;
    return new NextResponse(csv, { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao exportar" }, { status: 400 }); }
}
