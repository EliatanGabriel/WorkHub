import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listDemands } from "@/modules/demands/service";
import { listMilestones, listProjects } from "@/modules/projects/service";
import { listUsers } from "@/modules/users/service";
import { DemandsView } from "@/components/demands/demands-view";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default async function DemandsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [rows, projects, users, milestones] = await Promise.all([
    listDemands({ projectId: sp.projectId, assigneeId: sp.assigneeId, milestoneId: sp.milestoneId, status: sp.status, type: sp.type, priority: sp.priority, q: sp.q }),
    listProjects(),
    listUsers(),
    listMilestones(),
  ]);

  return (
    <div className="space-y-6">
      <TutorialHint
        id="demands"
        title="Como usar Demandas"
        steps={[
          { title: "Criar demanda", description: "Clique em 'Nova demanda', preencha título, tipo, prioridade e projeto." },
          { title: "Quadro Kanban", description: "Arraste demandas entre colunas para atualizar o status." },
          { title: "Filtros", description: "Use busca, filtros por projeto, tipo, prioridade e status para encontrar demandas." },
        ]}
      />
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Demandas</h1>
          <p className="text-sm text-muted-foreground">Quadro por status no estilo Jira, com filtros, busca e movimentação por arraste.</p>
        </div>
        <Button render={<Link href="/demands/new" />}><Plus className="size-4" />Nova demanda</Button>
      </div>
      <Suspense fallback={<div className="text-sm text-muted-foreground">Carregando demandas...</div>}>
        <DemandsView rows={rows} projects={projects.map((p) => ({ id: p.id, name: p.name }))} users={users} milestones={milestones} />
      </Suspense>
    </div>
  );
}
