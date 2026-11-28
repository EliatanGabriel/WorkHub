import { NextRequest, NextResponse } from "next/server";
import { verifyAccessCookie, ACCESS_COOKIE } from "@/lib/security/access";
import { parseReportFilters } from "@/modules/reports/filters";
import { getDemandsReport, getProductivityReport, getProjectsReport, getQaReport } from "@/modules/reports/service";
import { csvResponse, toCsv } from "@/lib/csv";
import { formatDate, formatDateTime } from "@/lib/dates";

export async function GET(req: NextRequest) {
  const password = process.env.WORKHUB_ACCESS_PASSWORD;
  if (process.env.NODE_ENV === "production" && !password) {
    return NextResponse.json({ error: "WORKHUB_ACCESS_PASSWORD must be set in production" }, { status: 503 });
  }
  if (password) {
    const value = req.cookies.get(ACCESS_COOKIE)?.value;
    if (!await verifyAccessCookie(value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const filters = parseReportFilters(sp);
  const report = sp.report ?? "overview";
  const stamp = new Date().toISOString().slice(0,10);

  if (report === "projects") {
    const r = await getProjectsReport(filters);
    return csvResponse(toCsv(r.table, [
      { key:"name", header:"Projeto" }, { key:"status", header:"Status" }, { key:"demands", header:"Demandas" }, { key:"open", header:"Abertas" }, { key:"bugs", header:"Bugs" },
    ]), `relatorio-projetos-${stamp}.csv`);
  }
  if (report === "demands") {
    const r = await getDemandsReport(filters);
    return csvResponse(toCsv(r.table.map(t=>({...t, dueDate: t.dueDate ? formatDate(t.dueDate) : ""})), [
      { key:"title", header:"Título" }, { key:"project", header:"Projeto" }, { key:"type", header:"Tipo" }, { key:"priority", header:"Prioridade" }, { key:"status", header:"Status" }, { key:"dueDate", header:"Vencimento" },
    ]), `relatorio-demandas-${stamp}.csv`);
  }
  if (report === "qa") {
    const r = await getQaReport(filters);
    return csvResponse(toCsv(r.table.map(t=>({...t, executedAt: formatDateTime(t.executedAt), bug: t.bug ? "Sim" : "Não"})), [
      { key:"caseCode", header:"Caso" }, { key:"project", header:"Projeto" }, { key:"result", header:"Resultado" }, { key:"executedAt", header:"Executado em" }, { key:"bug", header:"Bug" },
    ]), `relatorio-qa-${stamp}.csv`);
  }
  if (report === "productivity") {
    const r = await getProductivityReport(filters);
    return csvResponse(toCsv(r.table.map(t=>({...t, dueDate: t.dueDate ? formatDate(t.dueDate) : ""})), [
      { key:"title", header:"Título" }, { key:"project", header:"Projeto" }, { key:"category", header:"Categoria" }, { key:"priority", header:"Prioridade" }, { key:"status", header:"Status" }, { key:"dueDate", header:"Vencimento" },
    ]), `relatorio-produtividade-${stamp}.csv`);
  }
  const [p,d,q,t] = await Promise.all([getProjectsReport(filters), getDemandsReport(filters), getQaReport(filters), getProductivityReport(filters)]);
  return csvResponse(toCsv([
    { section:"Projetos", metric:"Total", value:p.table.length },
    { section:"Demandas", metric:"Total", value:d.table.length },
    { section:"QA", metric:"Execuções", value:q.totalExecutions },
    { section:"QA", metric:"Taxa de aprovação (%)", value:q.approvalRate },
    { section:"Produtividade", metric:"Concluídas", value:t.table.filter(x=>x.status==="CONCLUIDA").length },
    { section:"Produtividade", metric:"Atrasadas", value:t.overdue },
  ], [{key:"section",header:"Seção"},{key:"metric",header:"Métrica"},{key:"value",header:"Valor"}]), `relatorio-visao-geral-${stamp}.csv`);
}
