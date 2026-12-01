import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { projects, demands } from "@/lib/db/schema";
import { z } from "zod";

const importProjectSchema = z.object({
  name: z.string().min(1),
  identifier: z.string().min(1),
  description: z.string().optional(),
  category: z.string().optional(),
  status: z.string().optional(),
});

const importDemandSchema = z.object({
  title: z.string().min(1),
  type: z.string().optional(),
  priority: z.string().optional(),
  status: z.string().optional(),
  projectId: z.string().optional(),
  description: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, data } = body;

    if (!type || !Array.isArray(data)) {
      return NextResponse.json({ error: "Formato inválido: { type, data: [] }" }, { status: 400 });
    }

    let imported = 0;
    const errors: string[] = [];

    if (type === "projects") {
      for (const item of data) {
        const parsed = importProjectSchema.safeParse(item);
        if (!parsed.success) {
          errors.push(`Projeto inválido: ${JSON.stringify(item)}`);
          continue;
        }
        const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        await db.insert(projects).values({
          id,
          name: parsed.data.name,
          description: parsed.data.description || null,
          identifier: parsed.data.identifier,
          category: parsed.data.category || null,
          status: (parsed.data.status as any) || "active",
          technologies: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        imported++;
      }
    } else if (type === "demands") {
      for (const item of data) {
        const parsed = importDemandSchema.safeParse(item);
        if (!parsed.success) {
          errors.push(`Demanda inválida: ${JSON.stringify(item)}`);
          continue;
        }
        const id = `dem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        await db.insert(demands).values({
          id,
          title: parsed.data.title,
          description: parsed.data.description || null,
          type: (parsed.data.type as any) || "TAREFA",
          projectId: parsed.data.projectId || null,
          priority: (parsed.data.priority as any) || "MEDIA",
          status: (parsed.data.status as any) || "BACKLOG",
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        imported++;
      }
    } else {
      return NextResponse.json({ error: `Tipo desconhecido: ${type}` }, { status: 400 });
    }

    return NextResponse.json({ success: true, imported, errors }, { status: 200 });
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
    description: "Importa dados via JSON: { type: 'projects'|'demands', data: [...] }",
  });
}