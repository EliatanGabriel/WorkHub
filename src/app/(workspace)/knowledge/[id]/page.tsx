import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Star, Archive, ArchiveRestore, ArrowLeft, FolderKanban, Tag, Calendar, Clock, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getKnowledgeNoteById } from "@/modules/knowledge/service";
import { archiveKnowledgeNoteAction, toggleKnowledgeFavoriteAction, unarchiveKnowledgeNoteAction, deleteKnowledgeNoteAction } from "@/modules/knowledge/actions";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { formatDate, formatDateTime } from "@/lib/dates";
import { Markdown } from "@/components/knowledge/markdown";
import { DeleteNoteButton } from "@/components/knowledge/delete-note-button";

export default async function KnowledgeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getKnowledgeNoteById(id);
  if (!data) notFound();
  const { note, project, category } = data;
  const noteAttachments = await listAttachments("note", note.id);
  const tags = Array.isArray(note.tags) ? note.tags : [];
  const fav = toggleKnowledgeFavoriteAction.bind(null, note.id, !note.isFavorite);
  const arch = archiveKnowledgeNoteAction.bind(null, note.id);
  const unarch = unarchiveKnowledgeNoteAction.bind(null, note.id);
  const del = deleteKnowledgeNoteAction.bind(null, note.id);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Voltar */}
      <div><Button variant="ghost" size="sm" render={<Link href="/knowledge" />} className="px-2 text-muted-foreground"><ArrowLeft className="size-4" /> Voltar</Button></div>

      {/* Cabeçalho */}
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">{note.title}{note.isFavorite && <Star className="size-4 shrink-0 fill-amber-400 text-amber-400" />}</h1>
            {note.archivedAt && <Badge variant="outline" className="mt-2 gap-1"><Archive className="size-3" /> Arquivada · {formatDate(note.archivedAt)}</Badge>}
          </div>
        </div>
        {/* meta */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {category ? <span className="inline-flex items-center gap-1"><Tag className="size-3.5" />{category.name}</span> : <span className="inline-flex items-center gap-1"><Tag className="size-3.5" />Sem categoria</span>}
          {project ? <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1 hover:underline"><FolderKanban className="size-3.5" />{project.name}</Link> : <span className="inline-flex items-center gap-1"><FolderKanban className="size-3.5" />Sem projeto</span>}
          <span className="inline-flex items-center gap-1"><Calendar className="size-3.5" />Criada {formatDate(note.createdAt)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Atualizada {formatDateTime(note.updatedAt)}</span>
        </div>
        {tags.length > 0 && <div className="flex flex-wrap gap-1">{tags.map((t) => <Badge key={t} variant="outline" className="text-[11px]">{t}</Badge>)}</div>}
      </header>

      {/* Ações */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" render={<Link href={`/knowledge/${note.id}/edit`} />}><Pencil className="size-4" /> Editar</Button>
        <form action={fav}><Button type="submit" variant="outline" size="sm"><Star className={`size-4 ${note.isFavorite ? "fill-amber-400 text-amber-400" : ""}`} /> {note.isFavorite ? "Remover favorito" : "Favoritar"}</Button></form>
        {note.archivedAt ? (
          <form action={unarch}><Button type="submit" variant="outline" size="sm"><ArchiveRestore className="size-4" /> Restaurar</Button></form>
        ) : (
          <form action={arch}><Button type="submit" variant="outline" size="sm"><Archive className="size-4" /> Arquivar</Button></form>
        )}
        <DeleteNoteButton action={del} />
      </div>

      {/* Conteúdo renderizado em Markdown */}
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="size-4" /> Conteúdo</CardTitle></CardHeader><CardContent><Markdown content={note.content} /></CardContent></Card>

      <AttachmentsPanel entityType="note" entityId={note.id} attachments={noteAttachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
    </div>
  );
}
