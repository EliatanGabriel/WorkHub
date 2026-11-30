import { and, asc, isNull, like, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  demands,
  goals,
  inboxItems,
  knowledgeNotes,
  projectVersions,
  projects,
  qaCases,
  tasks,
  templates,
} from "@/lib/db/schema";
import { searchQuerySchema } from "@/lib/validations/workhub2";

export type SearchCategory =
  | "projects"
  | "demands"
  | "tasks"
  | "knowledge"
  | "qa_cases"
  | "releases"
  | "goals"
  | "inbox"
  | "templates";

export type SearchResult = {
  category: SearchCategory;
  id: string;
  title: string;
  subtitle?: string | null;
  href: string;
};

export type SearchGroup = { category: SearchCategory; label: string; results: SearchResult[] };

export const SEARCH_CATEGORY_LABELS: Record<SearchCategory, string> = {
  projects: "Projetos",
  demands: "Demandas",
  tasks: "Tarefas",
  knowledge: "Base de conhecimento",
  qa_cases: "Casos de teste",
  releases: "Versões",
  goals: "Metas",
  inbox: "Caixa de entrada",
  templates: "Modelos",
};

function pattern(q: string) {
  const escaped = q.replace(/[\\%_]/g, (m) => `\\${m}`);
  return `%${escaped}%`;
}

/** Normaliza a consulta e aplica limites para evitar scans caros. */
export async function globalSearch(rawQuery: string, rawLimit = 8): Promise<SearchGroup[]> {
  const { q, limit } = searchQuerySchema.parse({ q: rawQuery, limit: rawLimit });
  const p = pattern(q);
  const take = Math.max(1, Math.min(limit, 50));

  const [projectRows, demandRows, taskRows, noteRows, caseRows, versionRows, goalRows, inboxRows, templateRows] = await Promise.all([
    db.select({ id: projects.id, name: projects.name, identifier: projects.identifier })
      .from(projects)
      .where(or(like(projects.name, p), like(projects.identifier, p), like(projects.description, p)))
      .orderBy(asc(projects.name)).limit(take),
    db.select({ id: demands.id, title: demands.title, type: demands.type })
      .from(demands)
      .where(or(like(demands.title, p), like(demands.description, p), like(demands.technicalNotes, p)))
      .orderBy(asc(demands.title)).limit(take),
    db.select({ id: tasks.id, title: tasks.title, status: tasks.status })
      .from(tasks)
      .where(or(like(tasks.title, p), like(tasks.description, p), like(tasks.notes, p)))
      .orderBy(asc(tasks.title)).limit(take),
    db.select({ id: knowledgeNotes.id, title: knowledgeNotes.title, content: knowledgeNotes.content })
      .from(knowledgeNotes)
      .where(and(isNull(knowledgeNotes.archivedAt), or(like(knowledgeNotes.title, p), like(knowledgeNotes.content, p))))
      .orderBy(asc(knowledgeNotes.title)).limit(take),
    db.select({ id: qaCases.id, title: qaCases.title, code: qaCases.code })
      .from(qaCases)
      .where(or(like(qaCases.title, p), like(qaCases.code, p), like(qaCases.description, p)))
      .orderBy(asc(qaCases.code)).limit(take),
    db.select({ id: projectVersions.id, name: projectVersions.name, number: projectVersions.number, projectId: projectVersions.projectId })
      .from(projectVersions)
      .where(or(like(projectVersions.name, p), like(projectVersions.number, p), like(projectVersions.changelog, p)))
      .orderBy(asc(projectVersions.name)).limit(take),
    db.select({ id: goals.id, title: goals.title, status: goals.status })
      .from(goals)
      .where(or(like(goals.title, p), like(goals.description, p)))
      .orderBy(asc(goals.title)).limit(take),
    db.select({ id: inboxItems.id, title: inboxItems.title, kind: inboxItems.kind })
      .from(inboxItems)
      .where(or(like(inboxItems.title, p), like(inboxItems.content, p)))
      .orderBy(asc(inboxItems.createdAt)).limit(take),
    db.select({ id: templates.id, name: templates.name, kind: templates.kind })
      .from(templates)
      .where(or(like(templates.name, p), like(templates.description, p)))
      .orderBy(asc(templates.name)).limit(take),
  ]);

  const groups: SearchGroup[] = [
    { category: "projects", label: SEARCH_CATEGORY_LABELS.projects, results: projectRows.map((r) => ({ category: "projects" as const, id: r.id, title: r.name, subtitle: r.identifier, href: `/projects/${r.id}` })) },
    { category: "demands", label: SEARCH_CATEGORY_LABELS.demands, results: demandRows.map((r) => ({ category: "demands" as const, id: r.id, title: r.title, subtitle: r.type, href: `/demands/${r.id}` })) },
    { category: "tasks", label: SEARCH_CATEGORY_LABELS.tasks, results: taskRows.map((r) => ({ category: "tasks" as const, id: r.id, title: r.title, subtitle: r.status, href: `/tasks/${r.id}` })) },
    { category: "knowledge", label: SEARCH_CATEGORY_LABELS.knowledge, results: noteRows.map((r) => ({ category: "knowledge" as const, id: r.id, title: r.title, subtitle: r.content?.slice(0, 90), href: `/knowledge/${r.id}` })) },
    { category: "qa_cases", label: SEARCH_CATEGORY_LABELS.qa_cases, results: caseRows.map((r) => ({ category: "qa_cases" as const, id: r.id, title: r.title, subtitle: r.code, href: `/qa/cases/${r.id}` })) },
    { category: "releases", label: SEARCH_CATEGORY_LABELS.releases, results: versionRows.map((r) => ({ category: "releases" as const, id: r.id, title: r.number ? `${r.number} — ${r.name}` : r.name, subtitle: r.number, href: `/projects/${r.projectId}/releases?version=${r.id}` })) },
    { category: "goals", label: SEARCH_CATEGORY_LABELS.goals, results: goalRows.map((r) => ({ category: "goals" as const, id: r.id, title: r.title, subtitle: r.status, href: `/goals?goal=${r.id}` })) },
    { category: "inbox", label: SEARCH_CATEGORY_LABELS.inbox, results: inboxRows.map((r) => ({ category: "inbox" as const, id: r.id, title: r.title, subtitle: r.kind, href: `/inbox?item=${r.id}` })) },
    { category: "templates", label: SEARCH_CATEGORY_LABELS.templates, results: templateRows.map((r) => ({ category: "templates" as const, id: r.id, title: r.name, subtitle: r.kind, href: `/templates?template=${r.id}` })) },
  ];

  return groups.filter((group) => group.results.length > 0);
}
