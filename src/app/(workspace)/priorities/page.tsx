import Link from "next/link";
import { Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormSelect } from "@/components/shared/form-select";
import { getPriorityItems, type PriorityLevel } from "@/modules/priorities/service";
import { listProjects } from "@/modules/projects/service";
import { listUsers } from "@/lib/users";
import { formatDate } from "@/lib/dates";

const LEVEL_META: Record<PriorityLevel, { label: string; className: string }> = {
  critical: { label: "Críticos", className: "bg-red-500/10 text-red-700 dark:text-red-400" },
  high: { label: "Altos", className: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  medium: { label: "Médios", className: "bg-blue-500/10 text-blue-700 dark:text-blue-400" },
  low: { label: "Baixos", className: "bg-muted text-muted-foreground" },
};

const KIND_LABELS: Record<string, string> = {
  task: "Tarefa",
  demand: "Demanda",
  stage: "Etapa",
  qa_execution: "Execução QA",
};

export default async function PrioritiesPage({ searchParams }: { searchParams?: Promise<{ projectId?: string; assigneeId?: string; kind?: string }> }) {
  const sp = (await searchParams) ?? {};
  const kind = sp.kind === "task" || sp.kind === "demand" || sp.kind === "stage" || sp.kind === "qa_execution" ? sp.kind : undefined;
  const [items, projects, users] = await Promise.all([
    getPriorityItems({ projectId: sp.projectId || undefined, assigneeId: sp.assigneeId || undefined, kind, limit: 100 }),
    listProjects().catch(() => []),
    listUsers().catch(() => []),
  ]);

  const grouped = (["critical", "high", "medium", "low"] as PriorityLevel[])
    .map((level) => ({ level, items: items.filter((i) => i.level === level) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Flag className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Central de prioridades</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">O que exige atenção agora, com pontuação determinística e os motivos de cada classificação.</p>
      </header>

      <form method="get" className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Projeto</span>
          <FormSelect name="projectId" defaultValue={sp.projectId ?? ""} ariaLabel="Projeto" triggerClassName="h-9 w-48" options={[{ value: "", label: "Todos os projetos" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
        </div>
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Responsável</span>
          <FormSelect name="assigneeId" defaultValue={sp.assigneeId ?? ""} ariaLabel="Responsável" triggerClassName="h-9 w-44" options={[{ value: "", label: "Todos" }, ...users.map((u) => ({ value: u.id, label: u.name }))]} />
        </div>
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Tipo</span>
          <FormSelect name="kind" defaultValue={kind ?? ""} ariaLabel="Tipo de item" triggerClassName="h-9 w-44" options={[{ value: "", label: "Todos os tipos" }, { value: "task", label: "Tarefas" }, { value: "demand", label: "Demandas" }, { value: "stage", label: "Etapas" }, { value: "qa_execution", label: "Execuções QA" }]} />
        </div>
        <Button type="submit" size="sm" variant="secondary">Filtrar</Button>
      </form>

      {grouped.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Nada exige atenção imediata com os filtros selecionados.</CardContent></Card>
      ) : grouped.map(({ level, items: levelItems }) => (
        <section key={level} className="space-y-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${LEVEL_META[level].className}`}>{LEVEL_META[level].label}</span>
            <span className="text-muted-foreground">({levelItems.length})</span>
          </h2>
          <div className="space-y-2">
            {levelItems.map((item) => (
              <div key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold tabular-nums" title="Pontuação calculada">{item.score}</span>
                <div className="min-w-0 flex-1">
                  <Link href={item.href} className="block truncate text-sm font-medium hover:underline">{item.title}</Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {KIND_LABELS[item.kind] ?? item.kind}
                    {item.projectName ? ` · ${item.projectName}` : ""}
                    {item.originalPriority ? ` · prioridade ${item.originalPriority}` : ""}
                    {item.dueDate ? ` · vence ${formatDate(item.dueDate)}` : ""}
                  </p>
                  {item.reasons.length ? <p className="mt-0.5 text-xs text-muted-foreground">{item.reasons.join(" · ")}</p> : null}
                </div>
                <Badge variant="outline" className="shrink-0">{LEVEL_META[item.level].label}</Badge>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
