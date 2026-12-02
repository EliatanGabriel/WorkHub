"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { createWorkflowStageAction, updateWorkflowStageAction } from "@/modules/workflows/actions";
import type { WorkflowEntityType, WorkflowProjectOption, WorkflowStageItem } from "./types";

const COLOR_PRESETS = ["#64748b", "#0ea5e9", "#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#ec4899"];
const DEFAULT_COLOR = "#64748b";

function normalizeName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function WorkflowStageDialog({
  open,
  onOpenChange,
  stage,
  projects,
  stages,
  defaultProjectId,
  defaultEntityType = "DEMAND",
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stage?: WorkflowStageItem | null;
  projects: WorkflowProjectOption[];
  stages: WorkflowStageItem[];
  defaultProjectId?: string | null;
  defaultEntityType?: WorkflowEntityType;
  onSaved: (mode: "create" | "edit") => void;
}) {
  const editing = Boolean(stage);
  const [projectId, setProjectId] = useState(stage?.projectId ?? defaultProjectId ?? "");
  const [entityType, setEntityType] = useState<WorkflowEntityType>(stage?.entityType ?? defaultEntityType);
  const [name, setName] = useState(stage?.name ?? "");
  const [color, setColor] = useState(stage?.color ?? DEFAULT_COLOR);
  const [isFinal, setIsFinal] = useState(stage?.isFinal ?? false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const dirty = editing
    ? stage!.name !== name ||
      stage!.color.toLowerCase() !== color.toLowerCase() ||
      stage!.isFinal !== isFinal ||
      (stage!.projectId ?? "") !== projectId ||
      stage!.entityType !== entityType
    : false;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Informe o nome da etapa.");
      return;
    }
    if (!/^#[0-9a-f]{6}$/i.test(color)) {
      setError("Selecione uma cor válida.");
      return;
    }
    const duplicate = stages.some((item) =>
      item.id !== stage?.id &&
      (item.projectId ?? "") === projectId &&
      item.entityType === entityType &&
      normalizeName(item.name) === normalizeName(trimmed)
    );
    if (duplicate) {
      setError("Já existe uma etapa com esse nome neste fluxo.");
      return;
    }

    setError(null);
    const payload = { projectId, entityType, name: trimmed, color, isFinal };
    startTransition(async () => {
      const result = stage
        ? await updateWorkflowStageAction(stage.id, payload)
        : await createWorkflowStageAction(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      onSaved(editing ? "edit" : "create");
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar etapa" : "Nova etapa"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Atualize o nome, a cor ou o posicionamento desta etapa no fluxo."
              : "Defina uma etapa para organizar o fluxo de demandas ou tarefas."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Escopo</span>
              <Select value={projectId || "global"} onValueChange={(value) => setProjectId(value === "global" ? "" : value ?? "")}>
                <SelectTrigger aria-label="Escopo do projeto" data-testid="workflow-scope" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="global">Global (todos os projetos)</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Tipo de workflow</span>
              <Select value={entityType} onValueChange={(value) => setEntityType(value === "TASK" ? "TASK" : "DEMAND")}>
                <SelectTrigger aria-label="Tipo de workflow" data-testid="workflow-entity" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DEMAND">Demandas</SelectItem>
                  <SelectItem value="TASK">Tarefas</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Nome da etapa *</span>
            <Input
              data-testid="workflow-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: Em revisão"
              maxLength={80}
              autoFocus
            />
          </label>

          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground">Cor identificadora</span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setColor(preset)}
                  aria-label={`Usar cor ${preset}`}
                  aria-pressed={color.toLowerCase() === preset}
                  className={cn(
                    "size-6 rounded-full border border-black/10 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    color.toLowerCase() === preset && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
                  )}
                  style={{ backgroundColor: preset }}
                />
              ))}
              <div className="ml-1 flex items-center gap-2 rounded-md border border-border/60 bg-muted/30 px-2 py-1">
                <input
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  aria-label="Selecionar cor personalizada"
                  className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] uppercase text-muted-foreground">{color}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Pré-visualização</p>
              {isFinal && (
                <Badge variant="outline" className="h-4 gap-0.5 border-amber-500/30 bg-amber-500/10 px-1.5 text-[9px] text-amber-700 dark:text-amber-400">
                  <Flag className="size-2.5" />
                  Final
                </Badge>
              )}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-7 w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="truncate text-sm font-medium">{name.trim() || "Nome da etapa"}</span>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 p-3">
            <input
              type="checkbox"
              data-testid="workflow-final"
              checked={isFinal}
              onChange={(event) => setIsFinal(event.target.checked)}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              <span className="block text-sm font-medium">Etapa final</span>
              <span className="block text-xs text-muted-foreground">Indica que o item chegou ao fim do fluxo.</span>
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="items-center">
            {editing && dirty && (
              <span className="mr-auto inline-flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                <span className="size-1.5 rounded-full bg-amber-500" />
                Alterações não salvas
              </span>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" data-testid="workflow-submit" disabled={pending || !name.trim()}>
              {pending ? "Salvando..." : editing ? "Salvar alterações" : "Criar etapa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
