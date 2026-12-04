import Link from "next/link";
import { Plus, Lightbulb, Sparkles, CheckCircle2, Star, Search, X, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listIdeas } from "@/modules/ideas/service";
import { listProjects } from "@/modules/projects/service";
import { archiveIdeaAction, toggleIdeaFavoriteAction, unarchiveIdeaAction } from "@/modules/ideas/actions";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { IdeaView, type IdeaRow } from "@/components/ideas/idea-view";

function serialize(rows: Awaited<ReturnType<typeof listIdeas>>): IdeaRow[] {
  return rows.map(({ idea, project }) => ({
    idea: {
      id: idea.id,
      title: idea.title,
      content: idea.content,
      projectId: idea.projectId,
      status: idea.status,
      priority: idea.priority,
      tags: Array.isArray(idea.tags) ? idea.tags : [],
      isFavorite: idea.isFavorite,
      archivedAt: idea.archivedAt ? idea.archivedAt.toISOString() : null,
      createdAt: idea.createdAt.toISOString(),
      updatedAt: idea.updatedAt.toISOString(),
    },
    project: project ? { id: project.id, name: project.name } : null,
  }));
}

export default async function IdeasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filters = { q: sp.q, projectId: sp.projectId, status: sp.status, favorites: sp.favorites === "1", archived: sp.archived === "1" };

  const [filteredRaw, allRaw, archivedRaw, projects] = await Promise.all([
    listIdeas(filters),
    listIdeas({}),
    listIdeas({ archived: true }),
    listProjects(),
  ]);

  const rows = serialize(filteredRaw);
  const all = serialize(allRaw);
  const archived = serialize(archivedRaw);
  const stats = computeStats(all, archived);

  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name ?? null;
  const hasActiveFilters = Boolean(sp.q || sp.projectId || sp.status || sp.favorites === "1" || sp.archived === "1");
  const filtered = hasActiveFilters || Boolean(sp.q);
  const selectClass = "h-9 rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const tagBase = (() => {
    const params = new URLSearchParams();
    if (sp.projectId) params.set("projectId", sp.projectId);
    if (sp.status) params.set("status", sp.status);
    if (sp.favorites === "1") params.set("favorites", "1");
    if (sp.archived === "1") params.set("archived", "1");
    const qs = params.toString();
    return `/ideas${qs ? `?${qs}` : ""}`;
  })();

  return (
    <div className="space-y-5">
      <TutorialHint
        id="ideas"
        title="Como usar o Banco de Ideias"
        steps={[
          { title: "Registrar uma ideia", description: "Clique em 'Nova ideia', descreva o contexto e vincule a um projeto." },
          { title: "Acompanhar", description: "Atualize o status para em análise, aprovada ou descartada." },
          { title: "Organizar", description: "Use tags, prioridade e favoritos para encontrar o que importa." },
        ]}
      />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Lightbulb className="size-5" /></span>
            <h1 className="text-2xl font-semibold tracking-tight">Ideias</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Registre e acompanhe as novas ideias de cada projeto em um só lugar.</p>
        </div>
        <Button render={<Link href={sp.projectId ? `/ideas/new?projectId=${sp.projectId}` : "/ideas/new"} />} size="sm"><Plus className="size-4" /> Nova ideia</Button>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumo das ideias">
        <Stat icon={<Lightbulb className="size-4" />} value={stats.total} label="Total de ideias" />
        <Stat icon={<Sparkles className="size-4" />} value={stats.new} label="Novas" tint="primary" />
        <Stat icon={<CheckCircle2 className="size-4" />} value={stats.approved} label="Aprovadas" tint="emerald" />
        <Stat icon={<Star className="size-4" />} value={stats.favorites} label="Favoritas" tint="amber" />
      </section>

      <Card>
        <CardContent className="pt-4">
          <form method="get" className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input name="q" placeholder="Buscar por título ou descrição" defaultValue={sp.q ?? ""} className="h-9 pl-8" aria-label="Pesquisar" />
              </div>
              <select name="projectId" defaultValue={sp.projectId ?? ""} className={selectClass} aria-label="Projeto"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <select name="status" defaultValue={sp.status ?? ""} className={selectClass} aria-label="Status"><option value="">Status</option><option value="NOVA">Nova</option><option value="EM_ANALISE">Em análise</option><option value="APROVADA">Aprovada</option><option value="DESCARTADA">Descartada</option></select>
              <Button type="submit" variant="secondary" size="sm"><Filter className="size-4" /> Filtrar</Button>
              {hasActiveFilters && <Button variant="ghost" size="sm" render={<Link href="/ideas" />}><X className="size-4" /> Limpar</Button>}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <label className="flex items-center gap-2"><input type="checkbox" name="favorites" value="1" defaultChecked={sp.favorites === "1"} className="size-4 rounded border-border" /> Favoritas</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="archived" value="1" defaultChecked={sp.archived === "1"} className="size-4 rounded border-border" /> Arquivadas</label>
            </div>
          </form>
          {hasActiveFilters && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3 text-xs">
              <span className="text-muted-foreground">Filtros ativos:</span>
              {sp.q && <FilterChip label={`busca: ${sp.q}`} />}
              {sp.projectId && <FilterChip label={`projeto: ${projectName(sp.projectId) ?? sp.projectId}`} />}
              {sp.status && <FilterChip label={`status: ${sp.status}`} />}
              {sp.favorites === "1" && <FilterChip label="favoritas" />}
              {sp.archived === "1" && <FilterChip label="arquivadas" />}
            </div>
          )}
        </CardContent>
      </Card>

      <IdeaView
        rows={rows}
        archivedView={sp.archived === "1"}
        filtered={filtered}
        clearHref="/ideas"
        newIdeaHref={sp.projectId ? `/ideas/new?projectId=${sp.projectId}` : "/ideas/new"}
        tagBase={tagBase}
        toggleIdeaFavoriteAction={toggleIdeaFavoriteAction}
        archiveIdeaAction={archiveIdeaAction}
        unarchiveIdeaAction={unarchiveIdeaAction}
      />
    </div>
  );
}

function computeStats(all: IdeaRow[], archived: IdeaRow[]) {
  return {
    total: all.length + archived.length,
    new: all.filter((r) => r.idea.status === "NOVA").length,
    approved: all.filter((r) => r.idea.status === "APROVADA").length,
    favorites: all.filter((r) => r.idea.isFavorite).length,
  };
}

function FilterChip({ label }: { label: string }) {
  return <span className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5">{label}</span>;
}

function Stat({ icon, value, label, tint = "primary" }: { icon: React.ReactNode; value: number; label: string; tint?: string }) {
  const tints: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    muted: "bg-muted text-muted-foreground",
  };
  return (
    <Card className="transition-shadow"><CardContent className="flex items-center gap-3 p-4">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tints[tint] ?? tints.primary}`}>{icon}</span>
      <div className="min-w-0"><p className="text-2xl font-semibold leading-none tabular-nums">{value}</p><p className="mt-1 truncate text-xs font-medium text-muted-foreground">{label}</p></div>
    </CardContent></Card>
  );
}
