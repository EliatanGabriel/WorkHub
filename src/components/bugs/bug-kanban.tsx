"use client";

import Link from "next/link";
import { Calendar, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { setBugStatusAction } from "@/modules/bugs/actions";
import { BUG_KANBAN_STATUSES, BUG_STATUS_LABELS, kanbanStatus } from "@/lib/bugs";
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
};

export function BugKanban({ bugs }: { bugs: KanbanBug[] }) {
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
                <article key={bug.id} className="rounded-lg border bg-card p-2.5 transition-colors hover:border-border">
                  <Link href={`/bugs/${bug.id}`} className="block text-sm font-medium leading-snug hover:underline">{bug.title}</Link>
                  {bug.projectName && <p className="mt-1 truncate text-[11px] text-muted-foreground">{bug.projectName}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5"><SeverityBadge severity={bug.severity} /><PriorityBadge priority={bug.priority} /></div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 truncate">{bug.assigneeName ? <><User className="size-3" />{bug.assigneeName}</> : "Sem responsável"}</span>
                    {bug.createdAt && <span className="inline-flex items-center gap-1 shrink-0"><Calendar className="size-3" />{new Date(bug.createdAt).toLocaleDateString("pt-BR")}</span>}
                  </div>
                  <label className="mt-2 block">
                    <span className="sr-only">Alterar status</span>
                    <select
                      defaultValue={status}
                      onChange={async (event) => { const next = event.target.value; if (next === kanbanStatus(bug.status)) return; await setBugStatusAction(bug.id, next); }}
                      className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-[11px]"
                      aria-label={`Alterar status de ${bug.title}`}
                    >
                      {BUG_KANBAN_STATUSES.map((s) => <option key={s} value={s}>{BUG_STATUS_LABELS[s]}</option>)}
                    </select>
                  </label>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}