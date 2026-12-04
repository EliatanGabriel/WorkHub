import { ShieldCheck, UserCheck, UsersRound } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { listUsersWithWorkload } from "@/modules/users/service";
import { createUserAction, deleteUserAction, toggleUserActiveAction, updateUserAction } from "@/modules/users/actions";
import { UserManager } from "@/components/users/user-manager";

export default async function UsersPage() {
  const users = await listUsersWithWorkload();
  const stats = {
    total: users.length,
    active: users.filter((user) => user.active).length,
    admins: users.filter((user) => user.role === "ADMIN").length,
  };
  return (
    <div className="space-y-5">
      <TutorialHint
        id="users"
        title="Como gerenciar usuários"
        steps={[
          { title: "Cadastre", description: "Adicione pessoas com nome, e-mail e perfil de acesso." },
          { title: "Atribua", description: "Usuários ativos aparecem na atribuição de demandas e tarefas." },
          { title: "Desative", description: "Prefira desativar a excluir quando houver histórico de trabalho." },
        ]}
      />
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UsersRound className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Usuários</h1>
        </div>
        <p className="text-sm text-muted-foreground">Gestão de pessoas para atribuição de demandas e tarefas.</p>
      </header>

      <section className="grid grid-cols-3 gap-3" aria-label="Resumo de usuários">
        <Card><CardContent className="flex items-center gap-3 p-4"><UsersRound className="size-5 text-muted-foreground" /><div><p className="text-2xl font-semibold tabular-nums">{stats.total}</p><p className="text-xs text-muted-foreground">Total</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-3 p-4"><UserCheck className="size-5 text-emerald-500" /><div><p className="text-2xl font-semibold tabular-nums">{stats.active}</p><p className="text-xs text-muted-foreground">Ativos</p></div></CardContent></Card>
        <Card><CardContent className="flex items-center gap-3 p-4"><ShieldCheck className="size-5 text-primary" /><div><p className="text-2xl font-semibold tabular-nums">{stats.admins}</p><p className="text-xs text-muted-foreground">Administradores</p></div></CardContent></Card>
      </section>

      <UserManager
        users={users.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          active: user.active,
          assignedDemands: user.assignedDemands,
          assignedTasks: user.assignedTasks,
        }))}
        createAction={createUserAction}
        updateAction={updateUserAction}
        toggleAction={toggleUserActiveAction}
        deleteAction={deleteUserAction}
      />
    </div>
  );
}
