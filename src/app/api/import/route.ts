import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { projects } from "@/lib/db/schema";
import { z } from "zod";

const importProjectSchema = z.object({
  name: z.string().trim().min(1, "Nome obrigatório"),
  identifier: z.string().trim().min(1, "Identificador obrigatório").max(20),
  description: z.string().optional(),
  category: z.string().optional(),
  status: z.enum(["not_started", "active", "paused", "completed", "archived"]).optional(),
});

type PreviewRow = {
  index: number;
  label: string;
  action: "create" | "skip";
  reason?: string;
};

export type ImportPreview = {
  type: "projects";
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

    if (type !== "projects") {
      return NextResponse.json({ error: "Tipo inválido. Use 'projects'." }, { status: 400 });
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
    description: "Importa dados via JSON: { type: 'projects', data: [...], dryRun?: boolean }",
  });
}
