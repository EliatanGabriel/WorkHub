"use client";

import { useState, useTransition } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SettingsValues } from "@/lib/validations/settings";

type Theme = SettingsValues["preferences"]["theme"];

export function PreferencesForm({ action, values }: { action: (formData: FormData) => Promise<void>; values: SettingsValues["preferences"] }) {
  const { setTheme } = useTheme();
  const [selected, setSelected] = useState<Theme>(values.theme);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setTheme(selected);
    startTransition(() => action(formData));
  }

  return (
    <form action={submit} className="space-y-4">
      <input type="hidden" name="theme" value={selected} />
      <div className="space-y-2">
        <Label>Tema</Label>
        <Select value={selected} onValueChange={(value) => setSelected(value as Theme)}>
          <SelectTrigger data-testid="settings-theme-select"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="system">Sistema</SelectItem>
            <SelectItem value="light">Claro</SelectItem>
            <SelectItem value="dark">Escuro</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" data-testid="settings-preferences-submit" disabled={pending}>{pending ? "Salvando..." : "Salvar preferências"}</Button>
    </form>
  );
}
