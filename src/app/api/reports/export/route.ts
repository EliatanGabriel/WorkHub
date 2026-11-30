import { NextRequest } from "next/server";
import { parseReportFilters } from "@/modules/reports/filters";
import { getDemandsReport, getOverviewSummary, getProductivityReport, getProjectsReport, getQaReport } from "@/modules/reports/service";
import { csvResponse, toCsv } from "@/lib/csv";
import { formatDate, formatDateTime, toDateInputValue } from "@/lib/dates";

const filterExportKeys = [
  ["from", "De"],
  ["to", "Até"],
  ["projectId", "Projeto"],
  ["status", "Status"],
  ["priority", "Prioridade"],
  ["type", "Tipo"],
  ["planId", "Plano"],
  ["suiteId", "Suíte"],
  ["caseId", "Caso"],
  ["projectVersionId", "Versão"],
  ["platform", "Plataforma"],
  ["demandId", "Demanda"],
  ["bugOnly", "Somente bugs"],
] as const;

function filterExport(sp: Record<string, string | undefined>, filters: ReturnType<typeof parseReportFilters>) {
  const items = filterExportKeys.map(([key, header]) => ({
    key: `filter_${key}`,
    header,
    value: key === "bugOnly" ? (filters.bugOnly ? "Sim" : "Não") : (sp[key] ?? ""),
  }));
  return {
    columns: items.map(({ key, header }) => ({ key, header })),
    values: Object.fromEntries(items.map(({ key, value }) => [key, value])),
    rows: items.map(({ header, value }) => ({ section: "Filtros", metric: header, value })),
  };
}

export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const filters = parseReportFilters(sp);
  const extra = filterExport(sp, filters);
  const report = sp.report ?? "overview";
  const stamp = toDateInputValue(new Date());

  if (report === "projects") {
    const r = await getProjectsReport(filters);
    return csvResponse(toCsv(r.table.map((t) => ({ ...t, ...extra.values })), [
      { key:"name", header:"Projeto" }, { key:"status", header:"Status" }, { key:"demands", header:"Demandas" }, { key:"open", header:"Abertas" }, { key:"bugs", header:"Bugs" },
      ...extra.columns,
    ]), `relatorio-projetos-${stamp}.csv`);
  }
  if (report === "demands") {
    const r = await getDemandsReport(filters);
    return csvResponse(toCsv(r.table.map((t)=>({...t, ...extra.values, dueDate: t.dueDate ? formatDate(t.dueDate) : ""})), [
      { key:"title", header:"Título" }, { key:"project", header:"Projeto" }, { key:"type", header:"Tipo" }, { key:"priority", header:"Prioridade" }, { key:"status", header:"Status" }, { key:"dueDate", header:"Vencimento" },
      ...extra.columns,
    ]), `relatorio-demandas-${stamp}.csv`);
  }
  if (report === "qa") {
    const r = await getQaReport(filters);
    return csvResponse(toCsv(r.table.map((t)=>({...t, ...extra.values, executedAt: formatDateTime(t.executedAt), bug: t.bug ? "Sim" : "Não", retest: t.retest ? "Sim" : "Não"})), [
      { key:"caseCode", header:"Caso" }, { key:"project", header:"Projeto" }, { key:"result", header:"Resultado" }, { key:"executedAt", header:"Executado em" }, { key:"bug", header:"Bug" },
      { key:"plan", header:"Plano" }, { key:"suite", header:"Suíte" }, { key:"version", header:"Versão" }, { key:"platform", header:"Plataforma" }, { key:"demand", header:"Demanda" }, { key:"retest", header:"Reteste" },
      ...extra.columns,
    ]), `relatorio-qa-${stamp}.csv`);
  }
  if (report === "productivity") {
    const r = await getProductivityReport(filters);
    return csvResponse(toCsv(r.table.map((t)=>({...t, ...extra.values, dueDate: t.dueDate ? formatDate(t.dueDate) : ""})), [
      { key:"title", header:"Título" }, { key:"project", header:"Projeto" }, { key:"category", header:"Categoria" }, { key:"priority", header:"Prioridade" }, { key:"status", header:"Status" }, { key:"dueDate", header:"Vencimento" },
      ...extra.columns,
    ]), `relatorio-produtividade-${stamp}.csv`);
  }
  const summary = await getOverviewSummary(filters);
  return csvResponse(toCsv([
    ...extra.rows,
    { section:"Projetos", metric:"Total", value:summary.projects },
    { section:"Demandas", metric:"Total", value:summary.demands },
    { section:"QA", metric:"Execuções", value:summary.executions },
    { section:"QA", metric:"Taxa de aprovação (%)", value:summary.approvalRate },
    { section:"QA", metric:"Casos", value:summary.totalCases },
    { section:"QA", metric:"Casos executados", value:summary.coveredCases },
    { section:"QA", metric:"Casos sem execução", value:summary.uncoveredCases },
    { section:"QA", metric:"Cobertura de casos (%)", value:summary.coverageRate },
    { section:"QA", metric:"Bugs vinculados", value:summary.linkedBugs },
    { section:"QA", metric:"Bugs abertos", value:summary.openBugs },
    { section:"QA", metric:"Bugs antigos", value:summary.oldBugs },
    { section:"QA", metric:"Retestes", value:summary.retests },
    { section:"QA", metric:"Taxa de reteste (%)", value:summary.retestRate },
    { section:"Produtividade", metric:"Concluídas", value:summary.completedTasks },
    { section:"Produtividade", metric:"Atrasadas", value:summary.overdueTasks },
  ], [{key:"section",header:"Seção"},{key:"metric",header:"Métrica"},{key:"value",header:"Valor"}]), `relatorio-visao-geral-${stamp}.csv`);
}
