"use client";

import { useState } from "react";
import Link from "next/link";
import { Star, Archive, ArchiveRestore, FolderKanban, Tag, LayoutGrid, List as ListIcon, Calendar, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/dates";
import type { toggleKnowledgeFavoriteAction as ToggleFav, archiveKnowledgeNoteAction as ArchiveAction, unarchiveKnowledgeNoteAction as UnarchiveAction } from "@/modules/knowledge/actions";

export type KnowledgeRow = {
  note: {
    id: string; title: string; content: string; categoryId: string | null; projectId: string | null;
    tags: string[]; isFavorite: boolean; archivedAt: string | null; createdAt: string; updatedAt: string;
  };
  project: { id: string; name: string } | null;
  category: { id: string; name: string } | null;
};

function excerpt(content: string, len = 120): string {
  const text = (content ?? "").replace(/```[\s\S]*?```/g, " ").replace(/[#>*_`~\[\]()]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > len ? text.slice(0, len).trimEnd() + "…" : text;
}

export function KnowledgeView({
  rows,
  archivedView,
  filtered,
  clearHref,
  newNoteHref,
  tagBase,
  toggleKnowledgeFavoriteAction,
  archiveKnowledgeNoteAction,
  unarchiveKnowledgeNoteAction,
}: {
  rows: KnowledgeRow[];
  archivedView: boolean;
  filtered: boolean;
  clearHref: string;
  newNoteHref?: string;
  tagBase?: string;
  toggleKnowledgeFavoriteAction: typeof ToggleFav;
  archiveKnowledgeNoteAction: typeof ArchiveAction;
  unarchiveKnowledgeNoteAction: typeof UnarchiveAction;
}) {
  const [view, setView] = useState<"list" | "cards">("list");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{rows.length} nota{rows.length !== 1 ? "s" : ""}{archivedView ? (rows.length !== 1 ? "s arquivadas" : " arquivada") : ""}</p>
        <div className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5" role="tablist" aria-label="Visualização">
          <button type="button" onClick={() => setView("list")} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${view === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-pressed={view === "list"}><ListIcon className="size-3.5" /> Lista</button>
          <button type="button" onClick={() => setView("cards")} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${view === "cards" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-pressed={view === "cards"}><LayoutGrid className="size-3.5" /> Cards</button>
        </div>
      </div>

      {rows.length === 0 ? (
        filtered ? (
          <EmptyState icon="search" title="Nenhum resultado" description="Nenhuma nota corresponde à pesquisa ou filtros selecionados." action={<Button size="sm" variant="outline" render={<Link href={clearHref} />}>Limpar filtros</Button>} />
        ) : archivedView ? (
          <EmptyState icon="empty" title="Nenhuma nota arquivada" description="Notas arquivadas aparecem aqui. Conteúdo e vínculos são preservados." />
        ) : (
          <EmptyState icon="empty" title="Nenhuma nota ainda" description="Crie sua primeira nota para começar a organizar sua base de conhecimento." action={newNoteHref ? <Button size="sm" render={<Link href={newNoteHref} />}><Plus className="size-4" /> Nova nota</Button> : undefined} />
        )
      ) : view === "list" ? (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Título</TableHead><TableHead className="text-xs">Projeto</TableHead><TableHead className="text-xs">Categoria</TableHead><TableHead className="text-xs">Tags</TableHead><TableHead className="text-xs">Atualizado</TableHead><TableHead className="text-right text-xs">Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(({ note, project, category }) => (
                <TableRow key={note.id}>
                  <TableCell className="max-w-[260px] font-medium">
                    <Link href={`/knowledge/${note.id}`} className="flex items-center gap-1.5 hover:underline">{note.isFavorite && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />}<span className="truncate">{note.title}</span></Link>
                    {note.archivedAt && <span className="ml-2 text-[10px] uppercase tracking-wide text-muted-foreground">Arquivada</span>}
                  </TableCell>
                  <TableCell className="max-w-[160px] truncate text-muted-foreground">{project?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{category?.name ?? "—"}</TableCell>
                  <TableCell><div className="flex flex-wrap gap-1">{note.tags.slice(0, 3).map((t) => tagBase ? <Link key={t} href={tagHrefStr(tagBase, t)} className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">{t}</Link> : <Badge key={t} variant="outline" className="text-[11px]">{t}</Badge>)}{note.tags.length > 3 && <span className="text-[11px] text-muted-foreground">+{note.tags.length - 3}</span>}</div></TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(note.updatedAt)}</TableCell>
                  <TableCell className="text-right"><div className="flex justify-end gap-0.5"><FavForm note={note} action={toggleKnowledgeFavoriteAction} /><ArchForm note={note} archive={archiveKnowledgeNoteAction} restore={unarchiveKnowledgeNoteAction} /></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ note, project, category }) => (
            <Card key={note.id} className="flex flex-col"><CardContent className="flex flex-1 flex-col gap-2.5 p-4">
              <div className="flex items-start justify-between gap-2"><Link href={`/knowledge/${note.id}`} className="line-clamp-2 font-medium hover:underline">{note.title}</Link><FavForm note={note} action={toggleKnowledgeFavoriteAction} /></div>
              <p className="line-clamp-3 flex-1 text-xs leading-5 text-muted-foreground">{excerpt(note.content) || "Sem conteúdo."}</p>
              <div className="flex flex-wrap items-center gap-1">{category && <Badge variant="secondary" className="gap-1 text-[10px]"><Tag className="size-3" />{category.name}</Badge>}{project && <Badge variant="outline" className="gap-1 text-[10px]"><FolderKanban className="size-3" />{project.name}</Badge>}{note.archivedAt && <Badge variant="outline" className="text-[10px]">Arquivada</Badge>}</div>
              {note.tags.length > 0 && <div className="flex flex-wrap gap-1">{note.tags.slice(0, 4).map((t) => tagBase ? <Link key={t} href={tagHrefStr(tagBase, t)} className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">{t}</Link> : <Badge key={t} variant="outline" className="text-[11px]">{t}</Badge>)}{note.tags.length > 4 && <span className="text-[11px] text-muted-foreground">+{note.tags.length - 4}</span>}</div>}
              <div className="flex items-center justify-between border-t border-border/50 pt-2 text-[11px] text-muted-foreground"><span className="inline-flex items-center gap-1"><Calendar className="size-3" />{formatDate(note.updatedAt)}</span><ArchForm note={note} archive={archiveKnowledgeNoteAction} restore={unarchiveKnowledgeNoteAction} /></div>
            </CardContent></Card>
          ))}
        </div>
      )}
    </div>
  );
}

function FavForm({ note, action }: { note: KnowledgeRow["note"]; action: typeof ToggleFav }) {
  return (<form action={action.bind(null, note.id, !note.isFavorite)}><Button type="submit" size="sm" variant="ghost" className="h-8 w-8 px-0" aria-label={note.isFavorite ? "Remover favorito" : "Favoritar"}><Star className={`size-4 ${note.isFavorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} /></Button></form>);
}
function ArchForm({ note, archive, restore }: { note: KnowledgeRow["note"]; archive: typeof ArchiveAction; restore: typeof UnarchiveAction }) {
  if (note.archivedAt) return (<form action={restore.bind(null, note.id)}><Button type="submit" size="sm" variant="ghost" className="h-8 px-1.5 text-xs text-muted-foreground hover:text-foreground" aria-label="Restaurar"><ArchiveRestore className="size-3.5" /><span className="hidden sm:inline">Restaurar</span></Button></form>);
  return (<form action={archive.bind(null, note.id)}><Button type="submit" size="sm" variant="ghost" className="h-8 px-1.5 text-muted-foreground" aria-label="Arquivar"><Archive className="size-3.5" /></Button></form>);
}

function tagHrefStr(base: string, t: string): string {
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}q=${encodeURIComponent(t)}`;
}
