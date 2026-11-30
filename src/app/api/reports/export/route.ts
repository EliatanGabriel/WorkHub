import { NextRequest } from "next/server";
import { parseReportFilters } from "@/modules/reports/filters";
import { getDemandsReport, getOverviewSummary, getProductivityReport, getProjectsReport, getQaReport } from "@/modules/reports/service";
import { csvResponse, toCsv } from "@/lib/csv";
import { formatDate, formatDateTime, toDateInputValue } from "@/lib/dates";

export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const filters = parseReportFilters(sp);
  const report = sp.report ?? "overview";
  const stamp = toDateInputValue(new Date());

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
  const summary = await getOverviewSummary(filters);
  return csvResponse(toCsv([
    { section:"Projetos", metric:"Total", value:summary.projects },
    { section:"Demandas", metric:"Total", value:summary.demands },
    { section:"QA", metric:"Execuções", value:summary.executions },
    { section:"QA", metric:"Taxa de aprovação (%)", value:summary.approvalRate },
    { section:"Produtividade", metric:"Concluídas", value:summary.completedTasks },
    { section:"Produtividade", metric:"Atrasadas", value:summary.overdueTasks },
  ], [{key:"section",header:"Seção"},{key:"metric",header:"Métrica"},{key:"value",header:"Valor"}]), `relatorio-visao-geral-${stamp}.csv`);
}
