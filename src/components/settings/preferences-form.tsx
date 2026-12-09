"use client";

import { useState, useTransition } from "react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SettingsValues } from "@/lib/validations/settings";

type Theme = SettingsValues["preferences"]["theme"];
type Locale = SettingsValues["preferences"]["locale"];

export function PreferencesForm({ action, values }: { action: (formData: FormData) => Promise<void>; values: SettingsValues["preferences"] }) {
  const { setTheme } = useTheme();
  const [selected, setSelected] = useState<Theme>(values.theme);
  const [locale, setLocale] = useState<Locale>(values.locale);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setTheme(selected);
    startTransition(() => action(formData));
  }

  return (
    <form action={submit} className="space-y-4">
      <input type="hidden" name="theme" value={selected} />
      <input type="hidden" name="locale" value={locale} />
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
      <div className="space-y-2">
        <Label>Idioma</Label>
        <Select value={locale} onValueChange={(value) => setLocale(value as Locale)}>
          <SelectTrigger data-testid="settings-locale-select" aria-label="Idioma da interface"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pt-BR">Português (Brasil)</SelectItem>
            <SelectItem value="en">English</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Aplica-se à navegação, cabeçalho e itens comuns. O conteúdo dos módulos permanece em português.</p>
      </div>
      <Button type="submit" data-testid="settings-preferences-submit" disabled={pending}>{pending ? "Salvando..." : "Salvar preferências"}</Button>
    </form>
  );
}
