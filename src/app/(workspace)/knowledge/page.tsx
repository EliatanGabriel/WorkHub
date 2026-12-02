import Link from "next/link";
import { Plus, Star, BookOpen, Tags, Clock, Search, Library, X, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listKnowledgeNotes } from "@/modules/knowledge/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { listProjects } from "@/modules/projects/service";
import { archiveKnowledgeNoteAction, toggleKnowledgeFavoriteAction, unarchiveKnowledgeNoteAction } from "@/modules/knowledge/actions";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { KnowledgeView, type KnowledgeRow } from "@/components/knowledge/knowledge-view";

function serialize(rows: Awaited<ReturnType<typeof listKnowledgeNotes>>): KnowledgeRow[] {
  return rows.map(({ note, project, category }) => ({
    note: {
      id: note.id, title: note.title, content: note.content, categoryId: note.categoryId, projectId: note.projectId,
      tags: Array.isArray(note.tags) ? note.tags : [], isFavorite: note.isFavorite,
      archivedAt: note.archivedAt ? note.archivedAt.toISOString() : null,
      createdAt: note.createdAt.toISOString(), updatedAt: note.updatedAt.toISOString(),
    },
    project: project ? { id: project.id, name: project.name } : null,
    category: category ? { id: category.id, name: category.name } : null,
  }));
}

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await ensureDefaultCategories();
  const sp = await searchParams;
  const filters = { q: sp.q, categoryId: sp.categoryId, projectId: sp.projectId, favorites: sp.favorites === "1", archived: sp.archived === "1" };

  const [filteredRaw, allRaw, archivedRaw, categories, projects] = await Promise.all([
    listKnowledgeNotes(filters),
    listKnowledgeNotes({}),
    listKnowledgeNotes({ archived: true }),
    listCategories({ includeArchived: true }),
    listProjects(),
  ]);

  const rows = serialize(filteredRaw);
  const all = serialize(allRaw);
  const archived = serialize(archivedRaw);

  const stats = computeStats(all, archived);

  const activeCats = categories.filter((c) => !c.archivedAt);
  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name ?? null;
  const catName = (id?: string) => categories.find((c) => c.id === id)?.name ?? null;

  const hasActiveFilters = Boolean(sp.q || sp.categoryId || sp.projectId || sp.favorites === "1" || sp.archived === "1");
  const filtered = hasActiveFilters || Boolean(sp.q);
  const selectClass = "h-9 rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  // build query base for tag links (preserve current filters; client appends q=tag)
  const tagBase = (() => {
    const params = new URLSearchParams();
    if (sp.categoryId) params.set("categoryId", sp.categoryId);
    if (sp.projectId) params.set("projectId", sp.projectId);
    if (sp.favorites === "1") params.set("favorites", "1");
    if (sp.archived === "1") params.set("archived", "1");
    const qs = params.toString();
    return `/knowledge${qs ? `?${qs}` : ""}`;
  })();

  return (
    <div className="space-y-5">
      {/* 1. Onboarding */}
      <TutorialHint
        id="knowledge"
        title="Como usar Base de Conhecimento"
        steps={[
          { title: "Criar uma nota", description: "Clique em 'Nova nota', escreva em Markdown e salve." },
          { title: "Organizar", description: "Use categorias, tags e projetos relacionados para estruturar." },
          { title: "Consultar e gerenciar", description: "Pesquise, favorite, arquive e edite suas notas." },
        ]}
      />

      {/* 2. Cabeçalho */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Library className="size-5" /></span>
            <h1 className="text-2xl font-semibold tracking-tight">Base de Conhecimento</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Organize suas notas, documentações e informações importantes em um só lugar.</p>
        </div>
        <Button render={<Link href="/knowledge/new" />} size="sm"><Plus className="size-4" /> Nova nota</Button>
      </header>

      {/* 3. Resumo */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumo da base de conhecimento">
        <Stat icon={<BookOpen className="size-4" />} value={stats.total} label="Total de notas" />
        <Stat icon={<Star className="size-4" />} value={stats.favorites} label="Favoritos" tint="amber" />
        <Stat icon={<Tags className="size-4" />} value={stats.categories} label="Categorias" tint="muted" />
        <Stat icon={<Clock className="size-4" />} value={stats.recent} label="Atualizadas recentemente" tint="emerald" />
      </section>

      {/* 4. Pesquisa e filtros */}
      <Card>
        <CardContent className="pt-4">
          <form method="get" className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input name="q" placeholder="Buscar por título ou conteúdo" defaultValue={sp.q ?? ""} className="h-9 pl-8" aria-label="Pesquisar" />
              </div>
              <select name="categoryId" defaultValue={sp.categoryId ?? ""} className={selectClass} aria-label="Categoria"><option value="">Categoria</option>{activeCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <select name="projectId" defaultValue={sp.projectId ?? ""} className={selectClass} aria-label="Projeto"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <Button type="submit" variant="secondary" size="sm"><Filter className="size-4" /> Filtrar</Button>
              {hasActiveFilters && <Button variant="ghost" size="sm" render={<Link href="/knowledge" />}><X className="size-4" /> Limpar</Button>}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <label className="flex items-center gap-2"><input type="checkbox" name="favorites" value="1" defaultChecked={sp.favorites === "1"} className="size-4 rounded border-border" /> Favoritos</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="archived" value="1" defaultChecked={sp.archived === "1"} className="size-4 rounded border-border" /> Arquivados</label>
            </div>
          </form>
          {hasActiveFilters && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3 text-xs">
              <span className="text-muted-foreground">Filtros ativos:</span>
              {sp.q && <FilterChip label={`busca: ${sp.q}`} />}
              {sp.categoryId && <FilterChip label={`categoria: ${catName(sp.categoryId) ?? sp.categoryId}`} />}
              {sp.projectId && <FilterChip label={`projeto: ${projectName(sp.projectId) ?? sp.projectId}`} />}
              {sp.favorites === "1" && <FilterChip label="favoritos" />}
              {sp.archived === "1" && <FilterChip label="arquivados" />}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5 + 6. Navegação e notas */}
      <KnowledgeView
        rows={rows}
        archivedView={sp.archived === "1"}
        filtered={filtered}
        clearHref="/knowledge"
        newNoteHref="/knowledge/new"
        tagBase={tagBase}
        toggleKnowledgeFavoriteAction={toggleKnowledgeFavoriteAction}
        archiveKnowledgeNoteAction={archiveKnowledgeNoteAction}
        unarchiveKnowledgeNoteAction={unarchiveKnowledgeNoteAction}
      />
    </div>
  );
}

const WEEK = 7 * 24 * 60 * 60 * 1000;
function computeStats(all: KnowledgeRow[], archived: KnowledgeRow[]) {
  const now = Date.now();
  return {
    total: all.length + archived.length,
    favorites: all.filter((r) => r.note.isFavorite).length,
    categories: new Set(all.map((r) => r.note.categoryId).filter(Boolean)).size,
    recent: all.filter((r) => now - new Date(r.note.updatedAt).getTime() <= WEEK).length,
  };
}

function FilterChip({ label }: { label: string }) { return <span className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5">{label}</span>; }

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
