import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listDemands } from "@/modules/demands/service";
import { listProjects } from "@/modules/projects/service";
import { DemandsView } from "@/components/demands/demands-view";

export default async function DemandsPage() {
  const [rows, projects] = await Promise.all([listDemands(), listProjects()]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Demandas</h1>
          <p className="text-sm text-muted-foreground">Quadro por status no estilo Jira, com filtros, busca e movimentação por arraste.</p>
        </div>
        <Button render={<Link href="/demands/new" />}><Plus className="size-4" />Nova demanda</Button>
      </div>
      <Suspense fallback={<div className="text-sm text-muted-foreground">Carregando demandas...</div>}>
        <DemandsView rows={rows} projects={projects.map((p) => ({ id: p.id, name: p.name }))} />
      </Suspense>
    </div>
  );
}
