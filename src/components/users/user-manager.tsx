"use client";

import { useState, useTransition } from "react";
import { Trash2, UserPlus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { createUserAction, deleteUserAction, toggleUserActiveAction, updateUserAction } from "@/modules/users/actions";

type ActionResult = { ok: boolean; message: string };

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  assignedDemands: number;
  assignedTasks: number;
};

const ROLE_LABELS: Record<string, string> = { ADMIN: "Administrador", MEMBER: "Membro", VIEWER: "Visualizador" };

export function UserManager({
  users,
  createAction,
  updateAction,
  toggleAction,
  deleteAction,
}: {
  users: UserRow[];
  createAction: typeof createUserAction;
  updateAction: typeof updateUserAction;
  toggleAction: typeof toggleUserActiveAction;
  deleteAction: typeof deleteUserAction;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<ActionResult | null>(null);

  function submitCreate(formData: FormData) {
    startTransition(async () => setMessage(await createAction(formData)));
  }

  function submitUpdate(id: string, formData: FormData) {
    startTransition(async () => setMessage(await updateAction(id, formData)));
  }

  function toggle(id: string, active: boolean) {
    startTransition(async () => {
      await toggleAction(id, active);
      setMessage({ ok: true, message: active ? "Usuário ativado." : "Usuário desativado." });
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      await deleteAction(id);
      setMessage({ ok: true, message: "Usuário removido." });
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserPlus className="size-4" /> Novo usuário</CardTitle>
          <CardDescription>Cadastre pessoas para atribuição de demandas e tarefas.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={submitCreate} className="grid gap-2 sm:grid-cols-[1fr_1fr_150px_auto_auto]">
            <label className="sr-only" htmlFor="new-user-name">Nome</label>
            <Input id="new-user-name" name="name" placeholder="Nome" required maxLength={120} />
            <label className="sr-only" htmlFor="new-user-email">E-mail</label>
            <Input id="new-user-email" name="email" type="email" placeholder="email@exemplo.com" required />
            <label className="sr-only" htmlFor="new-user-role">Perfil</label>
            <select id="new-user-role" name="role" defaultValue="MEMBER" className="h-9 rounded-md border border-border/70 bg-background px-2 text-sm" aria-label="Perfil do novo usuário">
              <option value="ADMIN">Administrador</option>
              <option value="MEMBER">Membro</option>
              <option value="VIEWER">Visualizador</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked /> Ativo</label>
            <Button type="submit" size="sm" disabled={pending}>Adicionar</Button>
          </form>
        </CardContent>
      </Card>

      {message && (
        <p role="status" className={`rounded-md border px-3 py-2 text-sm ${message.ok ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5 text-destructive"}`}>{message.message}</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UsersRound className="size-4" /> Usuários ({users.length})</CardTitle>
          <CardDescription>Edite dados, perfil e status. Usuários com atribuições podem ser desativados em vez de excluídos.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>E-mail</TableHead><TableHead>Perfil</TableHead><TableHead>Atribuições</TableHead><TableHead>Status</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell colSpan={6} className="p-0">
                    <form action={(fd) => submitUpdate(user.id, fd)} className="grid items-center gap-2 px-2 py-2 sm:grid-cols-[1.2fr_1.4fr_130px_120px_110px_auto]">
                      <label className="sr-only" htmlFor={`name-${user.id}`}>Nome</label>
                      <Input id={`name-${user.id}`} name="name" defaultValue={user.name} required maxLength={120} className="h-8" />
                      <label className="sr-only" htmlFor={`email-${user.id}`}>E-mail</label>
                      <Input id={`email-${user.id}`} name="email" type="email" defaultValue={user.email} required className="h-8" />
                      <select name="role" defaultValue={user.role} className="h-8 rounded-md border border-border/70 bg-background px-2 text-xs" aria-label={`Perfil de ${user.name}`}>
                        <option value="ADMIN">Administrador</option>
                        <option value="MEMBER">Membro</option>
                        <option value="VIEWER">Visualizador</option>
                      </select>
                      <span className="text-xs text-muted-foreground">{user.assignedDemands} demandas · {user.assignedTasks} tarefas</span>
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" name="active" defaultChecked={user.active} aria-label={`Usuário ${user.name} ativo`} />
                        <Badge variant={user.active ? "default" : "outline"}>{user.active ? "Ativo" : "Inativo"}</Badge>
                      </label>
                      <div className="flex gap-1">
                        <Button type="submit" size="sm" variant="secondary" disabled={pending}>Salvar</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => toggle(user.id, !user.active)} disabled={pending} aria-label={`${user.active ? "Desativar" : "Ativar"} ${user.name}`}>{user.active ? "Desativar" : "Ativar"}</Button>
                        <Button type="button" size="icon" variant="ghost" onClick={() => remove(user.id)} disabled={pending} aria-label={`Excluir ${user.name}`}><Trash2 className="size-4" /></Button>
                      </div>
                    </form>
                    <span className="sr-only">Perfil: {ROLE_LABELS[user.role] ?? user.role}</span>
                  </TableCell>
                </TableRow>
              ))}
              {users.length === 0 && (
                <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Nenhum usuário cadastrado.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
