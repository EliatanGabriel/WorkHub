"use client";

import { useState, useTransition } from "react";
import { X, Plus, CalendarDays, CheckSquare, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { createCalendarEventInlineAction } from "@/modules/calendar/actions";
import { createTaskInlineAction } from "@/modules/tasks/actions";

interface CalendarDayModalProps {
  date: string;
  onClose: () => void;
  onCreated: () => void;
}

export function CalendarDayModal({ date, onClose, onCreated }: CalendarDayModalProps) {
  const [mode, setMode] = useState<"choose" | "event" | "task">("choose");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const formattedDate = new Date(date + "T00:00:00").toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  function handleEventSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("startAt", fd.get("startAt")?.toString() || `${date}T09:00`);
    fd.set("endAt", fd.get("endAt")?.toString() || `${date}T10:00`);
    startTransition(async () => {
      try {
        await createCalendarEventInlineAction(fd);
        onCreated();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao criar evento");
      }
    });
  }

  function handleTaskSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("dueDate", date);
    fd.set("status", "A_FAZER");
    fd.set("type", "TAREFA");
    fd.set("priority", fd.get("priority")?.toString() || "MEDIA");
    startTransition(async () => {
      try {
        await createTaskInlineAction(fd);
        onCreated();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao criar tarefa");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-border/50 bg-popover shadow-2xl overflow-hidden animate-in fade-in-0 slide-in-from-bottom-4 sm:zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/50 px-5 py-4">
          <div>
            <h3 className="font-semibold text-base">Novo item</h3>
            <p className="text-xs text-muted-foreground capitalize">{formattedDate}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {error && (
            <div className="mb-3 rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {mode === "choose" && (
            <div className="grid gap-3">
              <button
                onClick={() => setMode("event")}
                className="flex items-center gap-3 rounded-xl border border-border/50 p-4 text-left transition-all hover:border-primary/30 hover:bg-primary/5 hover:shadow-sm"
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <CalendarDays className="size-5" />
                </div>
                <div>
                  <p className="font-medium text-sm">Novo evento</p>
                  <p className="text-xs text-muted-foreground">Criar um compromisso ou reunião</p>
                </div>
              </button>
              <button
                onClick={() => setMode("task")}
                className="flex items-center gap-3 rounded-xl border border-border/50 p-4 text-left transition-all hover:border-blue-300 hover:bg-blue-50/50 hover:shadow-sm dark:hover:border-blue-700 dark:hover:bg-blue-950/30"
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                  <CheckSquare className="size-5" />
                </div>
                <div>
                  <p className="font-medium text-sm">Nova tarefa</p>
                  <p className="text-xs text-muted-foreground">Criar uma tarefa com prazo</p>
                </div>
              </button>
            </div>
          )}

          {mode === "event" && (
            <form onSubmit={handleEventSubmit} className="space-y-3">
              <div>
                <label className="text-sm font-medium">Título</label>
                <Input name="title" placeholder="Nome do evento" required className="mt-1" />
              </div>
              <div>
                <label className="text-sm font-medium">Tipo</label>
                <select name="type" className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm">
                  <option value="PESSOAL">Pessoal</option>
                  <option value="PROFISSIONAL">Profissional</option>
                  <option value="OUTRO">Outro</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-sm font-medium">Início</label>
                  <Input name="startAt" type="datetime-local" defaultValue={`${date}T09:00`} className="mt-1" />
                </div>
                <div>
                  <label className="text-sm font-medium">Fim</label>
                  <Input name="endAt" type="datetime-local" defaultValue={`${date}T10:00`} className="mt-1" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Descrição</label>
                <Textarea name="description" placeholder="Detalhes (opcional)" className="mt-1" rows={2} />
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setMode("choose")} disabled={pending}>
                  Voltar
                </Button>
                <Button type="submit" size="sm" className="flex-1" disabled={pending}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {pending ? "Criando..." : "Criar evento"}
                </Button>
              </div>
            </form>
          )}

          {mode === "task" && (
            <form onSubmit={handleTaskSubmit} className="space-y-3">
              <div>
                <label className="text-sm font-medium">Título</label>
                <Input name="title" placeholder="Nome da tarefa" required className="mt-1" />
              </div>
              <div>
                <label className="text-sm font-medium">Prioridade</label>
                <select name="priority" className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm">
                  <option value="BAIXA">Baixa</option>
                  <option value="MEDIA">Média</option>
                  <option value="ALTA">Alta</option>
                  <option value="CRITICA">Crítica</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Descrição</label>
                <Textarea name="description" placeholder="Detalhes (opcional)" className="mt-1" rows={2} />
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setMode("choose")} disabled={pending}>
                  Voltar
                </Button>
                <Button type="submit" size="sm" className="flex-1" disabled={pending}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {pending ? "Criando..." : "Criar tarefa"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
