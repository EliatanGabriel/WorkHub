import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { db } from "@/lib/db/client";
import { demands, projects, qaExecutions, tasks } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 42;
const INK = rgb(0.12, 0.15, 0.2);
const MUTED = rgb(0.42, 0.46, 0.53);
const PRIMARY = rgb(0.39, 0.4, 0.95);
const EMERALD = rgb(0.06, 0.72, 0.51);
const AMBER = rgb(0.96, 0.62, 0.04);
const RED = rgb(0.86, 0.15, 0.15);

type Column<T> = { header: string; width: number; value: (row: T) => string };

function clean(value: unknown) {
  return String(value ?? "")
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\xFF\n]/g, "");
}

function truncate(font: PDFFont, text: string, size: number, maxWidth: number) {
  let value = clean(text).replace(/\n/g, " ");
  if (font.widthOfTextAtSize(value, size) <= maxWidth) return value;
  while (value.length > 1 && font.widthOfTextAtSize(`${value}...`, size) > maxWidth) value = value.slice(0, -1);
  return `${value}...`;
}

function statusColor(status: string) {
  if (["active", "EM_ANDAMENTO", "APROVADO", "completed", "CONCLUIDA", "RELEASED"].includes(status)) return EMERALD;
  if (["paused", "EM_REVISAO", "PLANNED", "BACKLOG", "A_FAZER", "not_started"].includes(status)) return AMBER;
  if (["archived", "CANCELADA", "REPROVADO", "BLoqueado"].includes(status)) return RED;
  return PRIMARY;
}

function wrapText(font: PDFFont, text: string, size: number, maxWidth: number) {
  const words = clean(text).split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function buildReport(input: {
  title: string;
  subtitle: string;
  metrics: Array<{ label: string; value: string }>;
  distribution?: Array<{ label: string; value: number }>;
  table?: { columns: Array<Column<Record<string, unknown>>>; rows: Array<Record<string, unknown>> };
}) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const newPage = () => {
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
    page.drawText(clean(input.title), { x: MARGIN, y, size: 13, font: bold, color: MUTED });
    y -= 26;
  };

  const ensure = (needed: number) => {
    if (y - needed < MARGIN + 24) newPage();
  };

  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 8, width: PAGE_WIDTH, height: 8, color: PRIMARY });
  page.drawText(clean(input.title), { x: MARGIN, y, size: 22, font: bold, color: INK });
  y -= 24;
  for (const line of wrapText(regular, input.subtitle, 10, PAGE_WIDTH - MARGIN * 2)) {
    page.drawText(line, { x: MARGIN, y, size: 10, font: regular, color: MUTED });
    y -= 14;
  }
  y -= 8;
  page.drawText(`Gerado em ${new Date().toLocaleString("pt-BR")}`, { x: MARGIN, y, size: 9, font: regular, color: MUTED });
  y -= 24;

  if (input.metrics.length) {
    const gap = 10;
    const cardWidth = (PAGE_WIDTH - MARGIN * 2 - gap * (input.metrics.length - 1)) / input.metrics.length;
    const cardHeight = 54;
    input.metrics.forEach((metric, index) => {
      const x = MARGIN + index * (cardWidth + gap);
      page.drawRectangle({ x, y: y - cardHeight, width: cardWidth, height: cardHeight, color: rgb(0.96, 0.97, 0.99), borderColor: rgb(0.89, 0.91, 0.94), borderWidth: 1 });
      page.drawText(truncate(regular, metric.label, 8, cardWidth - 16), { x: x + 8, y: y - 16, size: 8, font: regular, color: MUTED });
      page.drawText(truncate(bold, metric.value, 17, cardWidth - 16), { x: x + 8, y: y - 39, size: 17, font: bold, color: INK });
    });
    y -= cardHeight + 22;
  }

  if (input.distribution?.length) {
    ensure(30 + input.distribution.length * 22);
    page.drawText("Distribuicao por status", { x: MARGIN, y, size: 12, font: bold, color: INK });
    y -= 18;
    const total = Math.max(1, input.distribution.reduce((sum, item) => sum + item.value, 0));
    const chartWidth = PAGE_WIDTH - MARGIN * 2 - 150;
    for (const item of input.distribution) {
      const label = truncate(regular, item.label, 9, 100);
      page.drawText(label, { x: MARGIN, y: y - 4, size: 9, font: regular, color: INK });
      const width = Math.max(2, (item.value / total) * chartWidth);
      page.drawRectangle({ x: MARGIN + 108, y: y - 2, width: chartWidth, height: 11, color: rgb(0.94, 0.95, 0.97) });
      page.drawRectangle({ x: MARGIN + 108, y: y - 2, width, height: 11, color: statusColor(item.label) });
      page.drawText(String(item.value), { x: MARGIN + 112 + chartWidth, y: y - 2, size: 9, font: bold, color: INK });
      y -= 20;
    }
    y -= 10;
  }

  if (input.table) {
    const { columns, rows } = input.table;
    ensure(40);
    page.drawText("Detalhamento", { x: MARGIN, y, size: 12, font: bold, color: INK });
    y -= 18;
    const headerHeight = 20;
    const drawHeader = () => {
      page.drawRectangle({ x: MARGIN, y: y - headerHeight, width: PAGE_WIDTH - MARGIN * 2, height: headerHeight, color: rgb(0.93, 0.94, 0.97) });
      let x = MARGIN + 6;
      for (const column of columns) {
        page.drawText(truncate(bold, column.header, 8, column.width - 8), { x, y: y - 13, size: 8, font: bold, color: INK });
        x += column.width;
      }
      y -= headerHeight;
    };
    drawHeader();
    for (const [index, row] of rows.entries()) {
      const rowHeight = 18;
      if (y - rowHeight < MARGIN + 24) {
        newPage();
        drawHeader();
      }
      if (index % 2 === 1) page.drawRectangle({ x: MARGIN, y: y - rowHeight, width: PAGE_WIDTH - MARGIN * 2, height: rowHeight, color: rgb(0.975, 0.98, 0.99) });
      let x = MARGIN + 6;
      for (const column of columns) {
        page.drawText(truncate(regular, column.value(row), 8, column.width - 8), { x, y: y - 12, size: 8, font: regular, color: INK });
        x += column.width;
      }
      page.drawLine({ start: { x: MARGIN, y: y - rowHeight }, end: { x: PAGE_WIDTH - MARGIN, y: y - rowHeight }, thickness: 0.4, color: rgb(0.9, 0.92, 0.95) });
      y -= rowHeight;
    }
    y -= 10;
  }

  page.drawText("WorkHub - relatorio gerado automaticamente", { x: MARGIN, y: MARGIN - 18, size: 8, font: regular, color: MUTED });
  return Buffer.from(await pdf.save());
}

function countBy<T>(rows: T[], key: (row: T) => string) {
  const map = new Map<string, number>();
  for (const row of rows) map.set(key(row), (map.get(key(row)) ?? 0) + 1);
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "overview";

  try {
    let pdf: Buffer;
    const filename = `relatorio-${type}.pdf`;

    if (type === "projects") {
      const rows = await db.select().from(projects);
      pdf = await buildReport({
        title: "Relatorio de Projetos",
        subtitle: `${rows.length} projeto(s) cadastrado(s). Visao consolidada de status, categoria e identificador.`,
        metrics: [
          { label: "Total", value: String(rows.length) },
          { label: "Ativos", value: String(rows.filter((r) => r.status === "active").length) },
          { label: "Concluidos", value: String(rows.filter((r) => r.status === "completed").length) },
          { label: "Pausados", value: String(rows.filter((r) => r.status === "paused").length) },
        ],
        distribution: countBy(rows, (row) => row.status),
        table: {
          columns: [
            { header: "Projeto", width: 170, value: (row) => String(row.name ?? "") },
            { header: "Identificador", width: 90, value: (row) => String(row.identifier ?? "") },
            { header: "Status", width: 90, value: (row) => String(row.status ?? "") },
            { header: "Categoria", width: 160, value: (row) => String(row.category ?? "-") },
          ],
          rows: rows as unknown as Array<Record<string, unknown>>,
        },
      });
    } else if (type === "demands") {
      const rows = await db.select({ demand: demands, project: projects }).from(demands).leftJoin(projects, eq(demands.projectId, projects.id));
      const tableRows = rows.map(({ demand, project }) => ({ ...demand, projectName: project?.name ?? "-" }));
      pdf = await buildReport({
        title: "Relatorio de Demandas",
        subtitle: `${tableRows.length} demanda(s) registrada(s), com distribuicao por status, prioridade e projeto.`,
        metrics: [
          { label: "Total", value: String(tableRows.length) },
          { label: "Abertas", value: String(tableRows.filter((r) => !["CONCLUIDA", "CANCELADA"].includes(r.status)).length) },
          { label: "Bugs", value: String(tableRows.filter((r) => r.type === "BUG").length) },
          { label: "Concluidas", value: String(tableRows.filter((r) => r.status === "CONCLUIDA").length) },
        ],
        distribution: countBy(tableRows, (row) => row.status),
        table: {
          columns: [
            { header: "Titulo", width: 200, value: (row) => String(row.title ?? "") },
            { header: "Projeto", width: 110, value: (row) => String(row.projectName ?? "-") },
            { header: "Tipo", width: 70, value: (row) => String(row.type ?? "") },
            { header: "Prioridade", width: 60, value: (row) => String(row.priority ?? "") },
            { header: "Status", width: 70, value: (row) => String(row.status ?? "") },
          ],
          rows: tableRows as unknown as Array<Record<string, unknown>>,
        },
      });
    } else if (type === "qa") {
      const rows = await db.select().from(qaExecutions);
      const approved = rows.filter((row) => row.result === "APROVADO").length;
      const considered = rows.filter((row) => ["APROVADO", "REPROVADO", "BLOQUEADO"].includes(row.result)).length;
      pdf = await buildReport({
        title: "Relatorio de QA e Testes",
        subtitle: `${rows.length} execucao(oes) registradas. Taxa de aprovacao sobre execucoes consideradas.`,
        metrics: [
          { label: "Execucoes", value: String(rows.length) },
          { label: "Aprovadas", value: String(approved) },
          { label: "Reprovadas", value: String(rows.filter((row) => row.result === "REPROVADO").length) },
          { label: "Aprovacao", value: `${considered ? Math.round((approved / considered) * 100) : 0}%` },
        ],
        distribution: countBy(rows, (row) => row.result),
        table: {
          columns: [
            { header: "Resultado", width: 100, value: (row) => String(row.result ?? "") },
            { header: "Plataforma", width: 90, value: (row) => String(row.platform ?? "") },
            { header: "Ambiente", width: 120, value: (row) => String(row.environment ?? "-") },
            { header: "Versao testada", width: 110, value: (row) => String(row.testedVersion ?? "-") },
            { header: "Executado em", width: 90, value: (row) => new Date(row.executedAt as Date).toLocaleDateString("pt-BR") },
          ],
          rows: rows as unknown as Array<Record<string, unknown>>,
        },
      });
    } else if (type === "productivity") {
      const [tasksRows, demandRows] = await Promise.all([db.select().from(tasks), db.select().from(demands)]);
      const openTasks = tasksRows.filter((row) => !["CONCLUIDA", "CANCELADA"].includes(row.status));
      const overdue = openTasks.filter((row) => row.dueDate && row.dueDate < new Date());
      pdf = await buildReport({
        title: "Relatorio de Produtividade",
        subtitle: "Panorama de tarefas e demandas, com foco em prazos e conclusao.",
        metrics: [
          { label: "Tarefas", value: String(tasksRows.length) },
          { label: "Abertas", value: String(openTasks.length) },
          { label: "Atrasadas", value: String(overdue.length) },
          { label: "Demandas", value: String(demandRows.length) },
        ],
        distribution: countBy(tasksRows, (row) => row.status),
        table: {
          columns: [
            { header: "Tarefa", width: 240, value: (row) => String(row.title ?? "") },
            { header: "Status", width: 100, value: (row) => String(row.status ?? "") },
            { header: "Prioridade", width: 90, value: (row) => String(row.priority ?? "") },
            { header: "Prazo", width: 80, value: (row) => (row.dueDate ? new Date(row.dueDate as Date).toLocaleDateString("pt-BR") : "-") },
          ],
          rows: tasksRows as unknown as Array<Record<string, unknown>>,
        },
      });
    } else {
      const [projectRows, demandRows] = await Promise.all([db.select().from(projects), db.select().from(demands)]);
      pdf = await buildReport({
        title: "Relatorio WorkHub - Visao Geral",
        subtitle: "Resumo executivo de projetos e demandas do WorkHub.",
        metrics: [
          { label: "Projetos", value: String(projectRows.length) },
          { label: "Ativos", value: String(projectRows.filter((r) => r.status === "active").length) },
          { label: "Demandas", value: String(demandRows.length) },
          { label: "Bugs abertos", value: String(demandRows.filter((r) => r.type === "BUG" && !["CONCLUIDA", "CANCELADA"].includes(r.status)).length) },
        ],
        distribution: countBy(demandRows, (row) => row.status),
      });
    }

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[export/pdf] failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro na exportacao" },
      { status: 500 }
    );
  }
}
