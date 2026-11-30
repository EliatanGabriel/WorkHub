"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SettingsValues } from "@/lib/validations/settings";

export function ProfileForm({ action, values }: { action: (formData: FormData) => Promise<void>; values: SettingsValues["profile"] }) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={(formData) => startTransition(() => action(formData))} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="profile-name">Nome de exibição</Label>
          <Input id="profile-name" name="name" data-testid="settings-profile-name" defaultValue={values.name} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-email">E-mail</Label>
          <Input id="profile-email" name="email" type="email" data-testid="settings-profile-email" defaultValue={values.email} placeholder="voce@exemplo.com" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="profile-role">Função</Label>
        <Input id="profile-role" name="role" data-testid="settings-profile-role" defaultValue={values.role} placeholder="Ex.: Product Owner" />
      </div>
      <Button type="submit" data-testid="settings-profile-submit" disabled={pending}>{pending ? "Salvando..." : "Salvar perfil"}</Button>
    </form>
  );
}
