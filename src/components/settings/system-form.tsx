"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SettingsValues } from "@/lib/validations/settings";

type SystemValues = SettingsValues["system"];

export function SystemForm({ action, values }: { action: (formData: FormData) => Promise<void>; values: SystemValues }) {
  const [sort, setSort] = useState<SystemValues["defaultTaskSort"]>(values.defaultTaskSort);
  const [weekStart, setWeekStart] = useState<SystemValues["weekStartsOn"]>(values.weekStartsOn);
  const [pending, startTransition] = useTransition();
  return (
    <form action={(formData) => startTransition(() => action(formData))} className="space-y-4">
      <input type="hidden" name="defaultTaskSort" value={sort} />
      <input type="hidden" name="weekStartsOn" value={weekStart} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Ordenação padrão das tarefas</Label>
          <Select value={sort} onValueChange={(value) => setSort(value as SystemValues["defaultTaskSort"])}>
            <SelectTrigger data-testid="settings-task-sort"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="due_asc">Prazo ↑</SelectItem>
              <SelectItem value="due_desc">Prazo ↓</SelectItem>
              <SelectItem value="priority_desc">Prioridade</SelectItem>
              <SelectItem value="created_desc">Criação</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Início da semana</Label>
          <Select value={weekStart} onValueChange={(value) => setWeekStart(value as SystemValues["weekStartsOn"])}>
            <SelectTrigger data-testid="settings-week-start"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="sunday">Domingo</SelectItem>
              <SelectItem value="monday">Segunda-feira</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" data-testid="settings-system-submit" disabled={pending}>{pending ? "Salvando..." : "Salvar parâmetros"}</Button>
    </form>
  );
}
