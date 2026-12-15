"use client";

import Link from "next/link";
import { FormSelect } from "@/components/shared/form-select";
import { Calendar, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { setBugStatusAction, setBugWorkflowStageAction } from "@/modules/bugs/actions";
import { BUG_KANBAN_STATUSES, BUG_STATUS_LABELS, kanbanStatus } from "@/lib/bugs";
import { normalizeWorkflowName } from "@/lib/workflows";
import { PriorityBadge, SeverityBadge } from "./bug-badges";

type KanbanBug = {
  id: string;
  title: string;
  status: string;
  severity: string | null;
  priority: string | null;
  projectName?: string | null;
  assigneeName?: string | null;
  createdAt?: Date;
  workflowStageId?: string | null;
};

export type KanbanStage = { id: string; name: string; color: string; isFinal: boolean };

function BugCard({ bug, children }: { bug: KanbanBug; children: React.ReactNode }) {
  return (
    <article className="rounded-lg border bg-card p-2.5 transition-colors hover:border-border">
      <Link href={`/bugs/${bug.id}`} className="block text-sm font-medium leading-snug hover:underline">{bug.title}</Link>
      {bug.projectName && <p className="mt-1 truncate text-[11px] text-muted-foreground">{bug.projectName}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5"><SeverityBadge severity={bug.severity} /><PriorityBadge priority={bug.priority} /></div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 truncate">{bug.assigneeName ? <><User className="size-3" />{bug.assigneeName}</> : "Sem responsável"}</span>
        {bug.createdAt && <span className="inline-flex items-center gap-1 shrink-0"><Calendar className="size-3" />{new Date(bug.createdAt).toLocaleDateString("pt-BR")}</span>}
      </div>
      {children}
    </article>
  );
}

export function BugKanban({ bugs, stages }: { bugs: KanbanBug[]; stages?: KanbanStage[] }) {
  if (stages?.length) {
    const columns = stages;
    const stageOf = (bug: KanbanBug): string => {
      if (bug.workflowStageId && columns.some((s) => s.id === bug.workflowStageId)) return bug.workflowStageId;
      const byName = columns.find((s) => normalizeWorkflowName(s.name) === normalizeWorkflowName(BUG_STATUS_LABELS[kanbanStatus(bug.status)] ?? ""));
      return byName?.id ?? columns[0].id;
    };
    return (
      <div className="flex gap-3 overflow-x-auto pb-3">
        {columns.map((stage) => {
          const items = bugs.filter((bug) => stageOf(bug) === stage.id);
          return (
            <section key={stage.id} className="w-[280px] shrink-0 rounded-xl border border-border/60 bg-muted/20 p-2.5" aria-label={`Coluna ${stage.name}`}>
              <header className="mb-2 flex items-center justify-between px-1">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <span className="size-2 rounded-full" style={{ backgroundColor: stage.color }} />
                  {stage.name}
                  {stage.isFinal ? <Badge variant="outline" className="text-[10px]">Final</Badge> : null}
                </h3>
                <Badge variant="outline" className="text-[10px]">{items.length}</Badge>
              </header>
              <div className="space-y-2">
                {items.length === 0 ? <p className="rounded-lg border border-dashed px-3 py-6 text-center text-[11px] text-muted-foreground">Vazio</p> : items.map((bug) => (
                  <BugCard key={bug.id} bug={bug}>
                    <label className="mt-2 block">
                      <span className="sr-only">Alterar etapa</span>
                      <FormSelect
                        value={stageOf(bug)}
                        onValueChange={async (next) => { if (next === stageOf(bug)) return; await setBugWorkflowStageAction(bug.id, next); }}
                        ariaLabel={`Alterar etapa de ${bug.title}`}
                        triggerClassName="mt-1 h-8 text-[11px]"
                        options={columns.map((s) => ({ value: s.id, label: s.name }))}
                      />
                    </label>
                  </BugCard>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {BUG_KANBAN_STATUSES.map((status) => {
        const items = bugs.filter((bug) => kanbanStatus(bug.status) === status);
        return (
          <section key={status} className="w-[280px] shrink-0 rounded-xl border border-border/60 bg-muted/20 p-2.5" aria-label={`Coluna ${BUG_STATUS_LABELS[status]}`}>
            <header className="mb-2 flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{BUG_STATUS_LABELS[status]}</h3>
              <Badge variant="outline" className="text-[10px]">{items.length}</Badge>
            </header>
            <div className="space-y-2">
              {items.length === 0 ? <p className="rounded-lg border border-dashed px-3 py-6 text-center text-[11px] text-muted-foreground">Vazio</p> : items.map((bug) => (
                <BugCard key={bug.id} bug={bug}>
                  <label className="mt-2 block">
                    <span className="sr-only">Alterar status</span>
                    <FormSelect
                      value={status}
                      onValueChange={async (next) => { if (next === kanbanStatus(bug.status)) return; await setBugStatusAction(bug.id, next); }}
                      ariaLabel={`Alterar status de ${bug.title}`}
                      triggerClassName="mt-1 h-8 text-[11px]"
                      options={BUG_KANBAN_STATUSES.map((s) => ({ value: s, label: BUG_STATUS_LABELS[s] }))}
                    />
                  </label>
                </BugCard>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
