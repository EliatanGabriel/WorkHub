import Link from "next/link";
import { and, desc, eq, ne, notLike } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";
import { FormSelect } from "@/components/shared/form-select";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";

const ENTITY_LABELS: Record<string, string> = {
  project: "Projeto",
  task: "Tarefa",
  demand: "Demanda",
  bug: "Bug",
  project_idea: "Ideia",
  qa_execution: "Execução QA",
  qa_plan: "Plano QA",
  release: "Versão",
  template: "Modelo",
  inbox_item: "Inbox",
  project_feature: "Funcionalidade",
};

function entityHref(entityType: string, entityId: string | null): string | null {
  if (!entityId) return null;
  switch (entityType) {
    case "project": return `/projects/${entityId}`;
    case "task": return `/tasks/${entityId}`;
    case "bug": return `/bugs/${entityId}`;
    case "demand": return `/demands/${entityId}`;
    case "project_idea": return `/ideas/${entityId}`;
    case "qa_execution": return `/qa/executions/${entityId}`;
    case "qa_plan": return `/qa/plans/${entityId}`;
    case "release": return `/releases/${entityId}`;
    case "template": return "/templates";
    default: return null;
  }
}

export default async function WorkActivityPage({ searchParams }: { searchParams?: Promise<{ type?: string }> }) {
  const sp = (await searchParams) ?? {};
  const typeFilter = sp.type || "";
  const typeRows = await db.selectDistinct({ entityType: activityLogs.entityType }).from(activityLogs);
  const types = typeRows.map((r) => r.entityType).filter(Boolean).sort();
  const conditions = [ne(activityLogs.entityType, "system"), notLike(activityLogs.action, "webhook:%")];
  if (typeFilter) conditions.push(eq(activityLogs.entityType, typeFilter));
  const logs = await db.select().from(activityLogs).where(and(...conditions)).orderBy(desc(activityLogs.createdAt)).limit(200);
  const filtered = typeFilter ? logs.filter((l) => l.entityType === typeFilter) : logs;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Atividades</h1>
        <p className="text-sm text-muted-foreground">Histórico de ações registradas no espaço Trabalho (logs técnicos e de sistema ficam fora desta lista).</p>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Tipo de entidade</span>
          <FormSelect name="type" defaultValue={typeFilter} ariaLabel="Tipo de entidade" triggerClassName="h-9 w-52" options={[{ value: "", label: "Todos os tipos" }, ...types.map((t) => ({ value: t, label: ENTITY_LABELS[t] ?? t }))]} />
        </div>
        <Button type="submit" size="sm" variant="secondary">Filtrar</Button>
      </form>
      <div className="space-y-2">
        {filtered.map((log) => {
          const href = entityHref(log.entityType, log.entityId);
          return (
            <article key={log.id} className="rounded-lg border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {log.action}
                  <span className="text-muted-foreground"> · {ENTITY_LABELS[log.entityType] ?? log.entityType}</span>
                </p>
                <span className="text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</span>
              </div>
              {href ? <Link href={href} className="text-xs text-primary hover:underline">Abrir registro</Link> : null}
            </article>
          );
        })}
        {!filtered.length && <p className="text-sm text-muted-foreground">Nenhuma atividade registrada para este filtro.</p>}
      </div>
    </div>
  );
}
