"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ExternalLink,
  GitBranch,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { GanttDependency, GanttItem } from "./types";
import {
  DEPENDENCY_TYPE_LABEL,
  TYPE_META,
  formatDateRange,
  formatLongDate,
  isCompletedStatus,
  isOverdue,
  priorityMeta,
  projectAccent,
  statusMeta,
} from "./gantt-utils";

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-0.5", className)}>
      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium">{children ?? "—"}</dd>
    </div>
  );
}

function DependencyRow({
  dependency,
  direction,
  itemById,
}: {
  dependency: GanttDependency;
  direction: "predecessor" | "successor";
  itemById: Map<string, GanttItem>;
}) {
  const otherId = direction === "predecessor" ? dependency.fromTaskId : dependency.toTaskId;
  const otherTitle = direction === "predecessor" ? dependency.fromTitle : dependency.toTitle;
  const otherStatus = direction === "predecessor" ? dependency.fromStatus : dependency.toStatus;
  const other = itemById.get(otherId);
  const status = statusMeta(otherStatus ?? "");
  const lag = dependency.lagDays ? ` · ${dependency.lagDays > 0 ? "+" : ""}${dependency.lagDays}d` : "";

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/15 px-2.5 py-2">
      <span className={cn("size-1.5 shrink-0 rounded-full", status.dot)} />
      <div className="min-w-0 flex-1">
        <Link href={other?.href ?? `/tasks/${otherId}`} className="block truncate text-xs font-medium hover:underline">
          {otherTitle}
        </Link>
        <p className="text-[10px] text-muted-foreground">
          {DEPENDENCY_TYPE_LABEL[dependency.type] ?? dependency.type}
          {lag}
        </p>
      </div>
      <span className="shrink-0 text-[10px] text-muted-foreground">{status.label}</span>
    </div>
  );
}

export function GanttDetailSheet({
  item,
  items,
  dependencies,
  todayKey,
  onClose,
}: {
  item: GanttItem | null;
  items: GanttItem[];
  dependencies: GanttDependency[];
  todayKey: string;
  onClose: () => void;
}) {
  if (!item) return null;

  const meta = TYPE_META[item.type];
  const status = statusMeta(item.status);
  const priority = priorityMeta(item.priority);
  const accent = projectAccent(item.projectId);
  const overdue = isOverdue(item, todayKey);
  const completed = isCompletedStatus(item.status);
  const itemById = new Map(items.map((entry) => [entry.id, entry]));
  const predecessors = dependencies.filter((dependency) => dependency.toTaskId === item.id);
  const successors = dependencies.filter((dependency) => dependency.fromTaskId === item.id);

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent className="w-full sm:max-w-md" data-testid="gantt-detail">
        <SheetHeader className="border-b border-border/60">
          <div className="flex flex-wrap items-center gap-1.5 pr-8">
            <Badge variant="outline" className={cn("gap-1", meta.soft, meta.text, meta.border)}>
              <span className={cn("size-3 text-muted-foreground")}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  {item.type === "MILESTONE" && (
                    <path d="M20.843 6.843A5 5 0 0 1 19.157 7.854L9 18.854V19.854A2 2 0 0 1 7 21.854H5A2 2 0 0 1 3 19.854V9A2 2 0 0 1 5 7H15L13.157 7.854A5 5 0 0 1 20.843 6.843ZM9 13V18M5 9H19M7 5H17V3H7V5Z" />
                  )}
                  {item.type === "DEMAND" && (
                    <path d="M12 3v8H7l5 5 5-5h-5v8H12zm0-2c-3.3 0-6 2.7-6 6s2.7 6 6 6s6-2.7 6-6s-2.7-6-6-6ZM8 9h8" />
                  )}
                  {item.type === "TASK" && (
                    <path d="M15 13V5H9l-3 6h6zM13 3V19M3 9h18M5 7h14" />
                  )}
                </svg>
              </span>
              {meta.label}
            </Badge>
            <Badge variant="outline" className="gap-1">
              <span className={cn("size-1.5 rounded-full", status.dot)} />
              {status.label}
            </Badge>
            {overdue && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="size-3" />
                Atrasado
              </Badge>
            )}
            {completed && (
              <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                Concluído
              </Badge>
            )}
          </div>
          <SheetTitle className="text-lg leading-tight">{item.title}</SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-1.5">
            <span className={cn("inline-flex items-center gap-1.5", accent.text)}>
              <span className={cn("size-1.5 rounded-full", accent.dot)} />
              {item.projectName ?? "Sem projeto"}
            </span>
            <span className="text-muted-foreground/50">·</span>
            <span>{formatDateRange(item.start, item.end)}</span>
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-4">
          {overdue && (
            <div className="flex gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                Este item está atrasado. O prazo terminou em <strong>{formatLongDate(item.end)}</strong> e o status ainda não
                indica conclusão.
              </p>
            </div>
          )}

          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold">Descrição</h3>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {item.description?.trim() || "Sem descrição cadastrada."}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold">
              <CalendarDays className="size-3.5 text-muted-foreground" />
              Planejamento
            </h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Field label="Início">{item.start ? formatLongDate(item.start) : "Não definido"}</Field>
              <Field label="Término">{item.end ? formatLongDate(item.end) : "Não definido"}</Field>
              <Field label="Projeto">
                <span className={cn("inline-flex items-center gap-1.5", item.projectId ? accent.text : "text-muted-foreground")}>
                  {item.projectName ?? "Sem projeto"}
                </span>
              </Field>
              <Field label="Responsável">
                {item.assigneeName ? (
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="size-3.5 text-muted-foreground" />
                    {item.assigneeName}
                  </span>
                ) : (
                  "Não atribuído"
                )}
              </Field>
              <Field label="Prioridade">
                {priority ? (
                  <span className={cn("inline-flex items-center gap-1.5", priority.text)}>
                    <span className={cn("size-1.5 rounded-full", priority.dot)} />
                    {priority.label}
                  </span>
                ) : (
                  "Não se aplica"
                )}
              </Field>
              <Field label="Status">
                <span className="inline-flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full", status.dot)} />
                  {status.label}
                </span>
              </Field>
              {item.milestoneName && <Field label="Milestone">{item.milestoneName}</Field>}
              {item.demandTitle && <Field label="Demanda">{item.demandTitle}</Field>}
            </dl>

            {item.progress !== null && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>Progresso do checklist</span>
                  <span className="font-medium text-foreground">{item.progress}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", meta.strong)} style={{ width: `${item.progress}%` }} />
                </div>
              </div>
            )}
          </section>

          {item.type === "TASK" && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold">
                <GitBranch className="size-3.5 text-muted-foreground" />
                Dependências
              </h3>
              {predecessors.length === 0 && successors.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma dependência cadastrada para esta tarefa.</p>
              ) : (
                <div className="space-y-3">
                  {predecessors.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Bloqueado por</p>
                      {predecessors.map((dependency) => (
                        <DependencyRow
                          key={dependency.id}
                          dependency={dependency}
                          direction="predecessor"
                          itemById={itemById}
                        />
                      ))}
                    </div>
                  )}
                  {successors.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Bloqueia</p>
                      {successors.map((dependency) => (
                        <DependencyRow
                          key={dependency.id}
                          dependency={dependency}
                          direction="successor"
                          itemById={itemById}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        <SheetFooter className="border-t border-border/60">
          <Button render={<Link href={item.href} />} className="w-full">
            <ExternalLink className="size-4" />
            Abrir {meta.label.toLowerCase()}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
