import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { projects, demands } from "@/lib/db/schema";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "overview";

  try {
    let html = "";

    if (type === "projects") {
      const rows = await db.select().from(projects);
      html = `
        <html><head><style>
          body { font-family: sans-serif; padding: 20px; }
          h1 { color: #6366f1; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
          th { background: #f1f5f9; font-weight: 600; }
          tr:nth-child(even) { background: #f8fafc; }
        </style></head><body>
        <h1>Relatório de Projetos</h1>
        <p>Gerado em: ${new Date().toLocaleString("pt-BR")}</p>
        <table>
          <tr><th>Nome</th><th>Identificador</th><th>Status</th><th>Categoria</th></tr>
          ${rows.map((p) => `<tr><td>${p.name}</td><td>${p.identifier}</td><td>${p.status}</td><td>${p.category || "-"}</td></tr>`).join("")}
        </table>
        </body></html>`;
    } else if (type === "demands") {
      const rows = await db.select().from(demands);
      html = `
        <html><head><style>
          body { font-family: sans-serif; padding: 20px; }
          h1 { color: #6366f1; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
          th { background: #f1f5f9; font-weight: 600; }
          tr:nth-child(even) { background: #f8fafc; }
        </style></head><body>
        <h1>Relatório de Demandas</h1>
        <p>Gerado em: ${new Date().toLocaleString("pt-BR")}</p>
        <table>
          <tr><th>Título</th><th>Tipo</th><th>Prioridade</th><th>Status</th></tr>
          ${rows.map((d) => `<tr><td>${d.title}</td><td>${d.type}</td><td>${d.priority}</td><td>${d.status}</td></tr>`).join("")}
        </table>
        </body></html>`;
    } else {
      html = `
        <html><head><style>
          body { font-family: sans-serif; padding: 20px; }
          h1 { color: #6366f1; }
        </style></head><body>
        <h1>Relatório WorkHub</h1>
        <p>Gerado em: ${new Date().toLocaleString("pt-BR")}</p>
        <p>Use ?type=projects ou ?type=demands para relatórios específicos.</p>
        </body></html>`;
    }

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `inline; filename="relatorio-${type}.html"`,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro na exportação" },
      { status: 500 }
    );
  }
}