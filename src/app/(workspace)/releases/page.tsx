import Link from "next/link";
import { Plus, Package, CircleDot, CheckCircle2, CalendarClock, Rocket, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listProjects } from "@/modules/projects/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { listReleases } from "@/modules/releases/service";
import { createReleaseAction, deleteReleaseAction } from "@/modules/releases/actions";
import { ReleaseForm } from "@/components/releases/release-form";
import { ReleaseView, type ReleaseRow } from "@/components/releases/release-view";

export default async function ReleasesPage() {
  const [releases, projects] = await Promise.all([listReleases(), listProjects()]);
  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));

  const rows: ReleaseRow[] = releases.map(({ version, project, checklist }) => ({
    id: version.id, name: version.name, number: version.number, projectId: version.projectId, projectName: project?.name ?? null,
    status: version.status, targetDate: version.targetDate ? version.targetDate.toISOString() : null, releasedAt: version.releasedAt ? version.releasedAt.toISOString() : null,
    description: version.description, changelog: version.changelog, createdAt: version.createdAt.toISOString(), updatedAt: version.updatedAt.toISOString(),
    checklist: checklist.map((c) => ({ id: c.id, title: c.title, done: c.done, position: c.position })),
  }));

  const now = new Date();
  const stats = {
    total: rows.length,
    planned: rows.filter((r) => r.status === "PLANNED").length,
    inProgress: rows.filter((r) => r.status === "IN_PROGRESS").length,
    released: rows.filter((r) => r.status === "RELEASED").length,
    upcoming: rows.filter((r) => r.status !== "RELEASED" && r.status !== "CANCELLED" && r.targetDate && new Date(r.targetDate).getTime() >= now.getTime()).length,
  };

  return (
    <div className="space-y-5">
      {/* 1. Onboarding */}
      <TutorialHint
        id="releases"
        title="Como usar Versões e Releases"
        steps={[
          { title: "Criar versão", description: "Defina nome, projeto, número e data de lançamento." },
          { title: "Organizar entrega", description: "Acompanhe checklists e itens relacionados." },
          { title: "Publicar release", description: "Registre o changelog e acompanhe o lançamento." },
        ]}
      />

      {/* 2. Cabeçalho */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Package className="size-5" /></span><h1 className="text-2xl font-semibold tracking-tight">Versões e Releases</h1></div>
          <p className="mt-1 text-sm text-muted-foreground">Planeje entregas, acompanhe checklists e registre changelogs dos seus projetos.</p>
        </div>
        <Button render={<Link href="#nova-versao" />} size="sm"><Plus className="size-4" /> Nova versão</Button>
      </header>

      {/* 3. Indicadores */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Indicadores de versões">
        <Stat icon={<Layers className="size-4" />} value={stats.total} label="Total de versões" />
        <Stat icon={<CircleDot className="size-4" />} value={stats.planned} label="Versões planejadas" tint="muted" />
        <Stat icon={<CircleDot className="size-4" />} value={stats.inProgress} label="Versões em andamento" tint="amber" />
        <Stat icon={<CheckCircle2 className="size-4" />} value={stats.released} label="Versões lançadas" tint="emerald" />
        <Stat icon={<CalendarClock className="size-4" />} value={stats.upcoming} label="Próximos lançamentos" tint="blue" />
      </section>

      {/* 4. Formulário de criação */}
      <section id="nova-versao" className="scroll-mt-24" aria-label="Nova versão">
        <Card><CardContent className="pt-4"><h2 className="mb-3 flex items-center gap-2 text-base font-medium"><Rocket className="size-4" /> Nova versão</h2><ReleaseForm mode="create" projects={projectOptions} action={createReleaseAction} submitLabel="Criar versão" cancelHref="/releases" /></CardContent></Card>
      </section>

      {/* 5 + 6. Listagem + filtros + visualização */}
      <ReleaseView rows={rows} projects={projectOptions} deleteReleaseAction={deleteReleaseAction} newVersionHref="#nova-versao" />
    </div>
  );
}

function Stat({ icon, value, label, tint = "primary" }: { icon: React.ReactNode; value: number; label: string; tint?: string }) {
  const tints: Record<string, string> = { primary: "bg-primary/10 text-primary", amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400", emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400", muted: "bg-muted text-muted-foreground" };
  return <Card className="transition-shadow"><CardContent className="flex items-center gap-3 p-4"><span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tints[tint] ?? tints.primary}`}>{icon}</span><div className="min-w-0"><p className="text-2xl font-semibold leading-none tabular-nums">{value}</p><p className="mt-1 truncate text-xs font-medium text-muted-foreground">{label}</p></div></CardContent></Card>;
}
