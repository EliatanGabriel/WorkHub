"use client";

import { useState } from "react";
import Link from "next/link";
import { Star, Archive, ArchiveRestore, FolderKanban, LayoutGrid, List as ListIcon, Calendar, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/dates";
import type { toggleIdeaFavoriteAction as ToggleFav, archiveIdeaAction as ArchiveAction, unarchiveIdeaAction as UnarchiveAction } from "@/modules/ideas/actions";
import type { ProjectIdeaPriority, ProjectIdeaStatus } from "@/lib/db/schema";

export type IdeaRow = {
  idea: {
    id: string;
    title: string;
    content: string;
    projectId: string | null;
    status: ProjectIdeaStatus;
    priority: ProjectIdeaPriority;
    tags: string[];
    isFavorite: boolean;
    archivedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  project: { id: string; name: string } | null;
};

const STATUS_LABELS: Record<ProjectIdeaStatus, string> = {
  NOVA: "Nova",
  EM_ANALISE: "Em análise",
  APROVADA: "Aprovada",
  DESCARTADA: "Descartada",
};

const STATUS_CLASSES: Record<ProjectIdeaStatus, string> = {
  NOVA: "border-primary/30 bg-primary/10 text-primary",
  EM_ANALISE: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  APROVADA: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  DESCARTADA: "border-border/60 bg-muted/40 text-muted-foreground",
};

const PRIORITY_LABELS: Record<ProjectIdeaPriority, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

export function StatusBadge({ status }: { status: ProjectIdeaStatus }) {
  return <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${STATUS_CLASSES[status]}`}>{STATUS_LABELS[status]}</span>;
}

function excerpt(content: string, len = 120): string {
  const text = (content ?? "").replace(/```[\s\S]*?```/g, " ").replace(/[#>*_`~\[\]()]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > len ? text.slice(0, len).trimEnd() + "…" : text;
}

export function IdeaView({
  rows,
  archivedView,
  filtered,
  clearHref,
  newIdeaHref,
  tagBase,
  toggleIdeaFavoriteAction,
  archiveIdeaAction,
  unarchiveIdeaAction,
}: {
  rows: IdeaRow[];
  archivedView: boolean;
  filtered: boolean;
  clearHref: string;
  newIdeaHref?: string;
  tagBase?: string;
  toggleIdeaFavoriteAction: typeof ToggleFav;
  archiveIdeaAction: typeof ArchiveAction;
  unarchiveIdeaAction: typeof UnarchiveAction;
}) {
  const [view, setView] = useState<"list" | "cards">("list");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{rows.length} ideia{rows.length !== 1 ? "s" : ""}{archivedView ? (rows.length !== 1 ? "s arquivadas" : " arquivada") : ""}</p>
        <div className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5" role="tablist" aria-label="Visualização">
          <button type="button" onClick={() => setView("list")} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${view === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-pressed={view === "list"}><ListIcon className="size-3.5" /> Lista</button>
          <button type="button" onClick={() => setView("cards")} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${view === "cards" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-pressed={view === "cards"}><LayoutGrid className="size-3.5" /> Cards</button>
        </div>
      </div>

      {rows.length === 0 ? (
        filtered ? (
          <EmptyState icon="search" title="Nenhum resultado" description="Nenhuma ideia corresponde à pesquisa ou filtros selecionados." action={<Button size="sm" variant="outline" render={<Link href={clearHref} />}>Limpar filtros</Button>} />
        ) : archivedView ? (
          <EmptyState icon="empty" title="Nenhuma ideia arquivada" description="Ideias arquivadas aparecem aqui. Conteúdo e vínculos são preservados." />
        ) : (
          <EmptyState icon="empty" title="Nenhuma ideia ainda" description="Registre a primeira ideia para começar a planejar os próximos passos dos seus projetos." action={newIdeaHref ? <Button size="sm" render={<Link href={newIdeaHref} />}><Plus className="size-4" /> Nova ideia</Button> : undefined} />
        )
      ) : view === "list" ? (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Ideia</TableHead><TableHead className="text-xs">Projeto</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs">Prioridade</TableHead><TableHead className="text-xs">Tags</TableHead><TableHead className="text-xs">Atualizada</TableHead><TableHead className="text-right text-xs">Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(({ idea, project }) => (
                <TableRow key={idea.id}>
                  <TableCell className="max-w-[280px] font-medium">
                    <Link href={`/ideas/${idea.id}`} className="flex items-center gap-1.5 hover:underline">{idea.isFavorite && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />}<span className="truncate">{idea.title}</span></Link>
                    {idea.archivedAt && <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground">Arquivada</span>}
                  </TableCell>
                  <TableCell className="max-w-[160px] truncate text-muted-foreground">{project?.name ?? "—"}</TableCell>
                  <TableCell><StatusBadge status={idea.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{PRIORITY_LABELS[idea.priority]}</TableCell>
                  <TableCell><div className="flex flex-wrap gap-1">{idea.tags.slice(0, 3).map((t) => tagBase ? <Link key={t} href={tagHrefStr(tagBase, t)} className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">{t}</Link> : <Badge key={t} variant="outline" className="text-[11px]">{t}</Badge>)}{idea.tags.length > 3 && <span className="text-[11px] text-muted-foreground">+{idea.tags.length - 3}</span>}</div></TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(idea.updatedAt)}</TableCell>
                  <TableCell className="text-right"><div className="flex justify-end gap-0.5"><FavForm idea={idea} action={toggleIdeaFavoriteAction} /><ArchForm idea={idea} archive={archiveIdeaAction} restore={unarchiveIdeaAction} /></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ idea, project }) => (
            <Card key={idea.id} className="flex flex-col"><CardContent className="flex flex-1 flex-col gap-2.5 p-4">
              <div className="flex items-start justify-between gap-2"><Link href={`/ideas/${idea.id}`} className="line-clamp-2 font-medium hover:underline">{idea.title}</Link><FavForm idea={idea} action={toggleIdeaFavoriteAction} /></div>
              <p className="line-clamp-3 flex-1 text-xs leading-5 text-muted-foreground">{excerpt(idea.content) || "Sem descrição."}</p>
              <div className="flex flex-wrap items-center gap-1"><StatusBadge status={idea.status} /><Badge variant="outline" className="text-[10px]">{PRIORITY_LABELS[idea.priority]}</Badge>{project && <Badge variant="outline" className="gap-1 text-[10px]"><FolderKanban className="size-3" />{project.name}</Badge>}{idea.archivedAt && <Badge variant="outline" className="text-[10px]">Arquivada</Badge>}</div>
              {idea.tags.length > 0 && <div className="flex flex-wrap gap-1">{idea.tags.slice(0, 4).map((t) => tagBase ? <Link key={t} href={tagHrefStr(tagBase, t)} className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">{t}</Link> : <Badge key={t} variant="outline" className="text-[11px]">{t}</Badge>)}{idea.tags.length > 4 && <span className="text-[11px] text-muted-foreground">+{idea.tags.length - 4}</span>}</div>}
              <div className="flex items-center justify-between border-t border-border/50 pt-2 text-[11px] text-muted-foreground"><span className="inline-flex items-center gap-1"><Calendar className="size-3" />{formatDate(idea.updatedAt)}</span><ArchForm idea={idea} archive={archiveIdeaAction} restore={unarchiveIdeaAction} /></div>
            </CardContent></Card>
          ))}
        </div>
      )}
    </div>
  );
}

function FavForm({ idea, action }: { idea: IdeaRow["idea"]; action: typeof ToggleFav }) {
  return (<form action={action.bind(null, idea.id, !idea.isFavorite)}><Button type="submit" size="sm" variant="ghost" className="h-8 w-8 px-0" aria-label={idea.isFavorite ? "Remover favorito" : "Favoritar"}><Star className={`size-4 ${idea.isFavorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} /></Button></form>);
}

function ArchForm({ idea, archive, restore }: { idea: IdeaRow["idea"]; archive: typeof ArchiveAction; restore: typeof UnarchiveAction }) {
  if (idea.archivedAt) return (<form action={restore.bind(null, idea.id)}><Button type="submit" size="sm" variant="ghost" className="h-8 px-1.5 text-xs text-muted-foreground hover:text-foreground" aria-label="Restaurar"><ArchiveRestore className="size-3.5" /><span className="hidden sm:inline">Restaurar</span></Button></form>);
  return (<form action={archive.bind(null, idea.id)}><Button type="submit" size="sm" variant="ghost" className="h-8 px-1.5 text-muted-foreground" aria-label="Arquivar"><Archive className="size-3.5" /></Button></form>);
}

function tagHrefStr(base: string, t: string): string {
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}q=${encodeURIComponent(t)}`;
}
