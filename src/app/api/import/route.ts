import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { demands, projects } from "@/lib/db/schema";
import { z } from "zod";

const importProjectSchema = z.object({
  name: z.string().trim().min(1, "Nome obrigatório"),
  identifier: z.string().trim().min(1, "Identificador obrigatório").max(20),
  description: z.string().optional(),
  category: z.string().optional(),
  status: z.enum(["not_started", "active", "paused", "completed", "archived"]).optional(),
});

const importDemandSchema = z.object({
  title: z.string().trim().min(1, "Título obrigatório"),
  type: z.enum(["BUG", "MELHORIA", "IMPLEMENTACAO", "TAREFA"]).optional(),
  priority: z.enum(["BAIXA", "MEDIA", "ALTA", "CRITICA"]).optional(),
  status: z.enum(["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]).optional(),
  projectId: z.string().optional(),
  description: z.string().optional(),
});

type PreviewRow = {
  index: number;
  label: string;
  action: "create" | "skip";
  reason?: string;
};

export type ImportPreview = {
  type: "projects" | "demands";
  dryRun: boolean;
  summary: { total: number; valid: number; invalid: number; duplicates: number };
  rows: PreviewRow[];
};

function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, data, dryRun = false } = body ?? {};

    if (type !== "projects" && type !== "demands") {
      return NextResponse.json({ error: "Tipo inválido. Use 'projects' ou 'demands'." }, { status: 400 });
    }
    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ error: "Formato inválido: { type, data: [] }" }, { status: 400 });
    }
    if (data.length > 5000) {
      return NextResponse.json({ error: "Limite de 5000 itens por importação." }, { status: 400 });
    }

    const rows: PreviewRow[] = [];
    let valid = 0;
    let invalid = 0;
    let duplicates = 0;
    let imported = 0;
    const errors: string[] = [];

    if (type === "projects") {
      const existing = await db.select({ identifier: projects.identifier }).from(projects);
      const identifiers = new Set(existing.map((row) => row.identifier.toUpperCase()));
      const seen = new Set<string>();

      for (const [index, item] of data.entries()) {
        const parsed = importProjectSchema.safeParse(item);
        if (!parsed.success) {
          invalid += 1;
          const reason = parsed.error.issues[0]?.message ?? "Projeto inválido";
          rows.push({ index, label: `Item ${index + 1}`, action: "skip", reason });
          errors.push(`Projeto ${index + 1}: ${reason}`);
          continue;
        }
        const identifier = parsed.data.identifier.toUpperCase();
        if (identifiers.has(identifier) || seen.has(identifier)) {
          duplicates += 1;
          rows.push({ index, label: parsed.data.name, action: "skip", reason: `Identificador já existe: ${identifier}` });
          continue;
        }
        seen.add(identifier);
        valid += 1;
        rows.push({ index, label: `${parsed.data.name} (${identifier})`, action: "create" });
        if (!dryRun) {
          await db.insert(projects).values({
            id: newId("proj"),
            name: parsed.data.name,
            description: parsed.data.description || null,
            identifier,
            category: parsed.data.category || null,
            status: parsed.data.status ?? "active",
            technologies: [],
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          imported += 1;
        }
      }
    } else {
      const existingProjects = await db.select({ id: projects.id }).from(projects);
      const projectIds = new Set(existingProjects.map((row) => row.id));
      const existingDemands = await db.select({ title: demands.title, projectId: demands.projectId }).from(demands);
      const demandKeys = new Set(existingDemands.map((row) => `${row.projectId ?? ""}::${row.title.trim().toLowerCase()}`));

      for (const [index, item] of data.entries()) {
        const parsed = importDemandSchema.safeParse(item);
        if (!parsed.success) {
          invalid += 1;
          const reason = parsed.error.issues[0]?.message ?? "Demanda inválida";
          rows.push({ index, label: `Item ${index + 1}`, action: "skip", reason });
          errors.push(`Demanda ${index + 1}: ${reason}`);
          continue;
        }
        const projectId = parsed.data.projectId?.trim() || null;
        if (projectId && !projectIds.has(projectId)) {
          invalid += 1;
          rows.push({ index, label: parsed.data.title, action: "skip", reason: "Projeto não encontrado" });
          errors.push(`Demanda ${index + 1}: projeto ${projectId} não encontrado`);
          continue;
        }
        const key = `${projectId ?? ""}::${parsed.data.title.trim().toLowerCase()}`;
        if (demandKeys.has(key)) {
          duplicates += 1;
          rows.push({ index, label: parsed.data.title, action: "skip", reason: "Demanda duplicada (mesmo título e projeto)" });
          continue;
        }
        demandKeys.add(key);
        valid += 1;
        rows.push({ index, label: parsed.data.title, action: "create" });
        if (!dryRun) {
          await db.insert(demands).values({
            id: newId("dem"),
            title: parsed.data.title,
            description: parsed.data.description || null,
            type: parsed.data.type ?? "TAREFA",
            projectId,
            priority: parsed.data.priority ?? "MEDIA",
            status: parsed.data.status ?? "BACKLOG",
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          imported += 1;
        }
      }
    }

    const preview: ImportPreview = {
      type,
      dryRun: Boolean(dryRun),
      summary: { total: data.length, valid, invalid, duplicates },
      rows,
    };

    return NextResponse.json({ success: true, imported, errors, preview }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro na importação" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: "operacional",
    endpoint: "/api/import",
    methods: ["POST"],
    description: "Importa dados via JSON: { type: 'projects'|'demands', data: [...], dryRun?: boolean }",
  });
}
