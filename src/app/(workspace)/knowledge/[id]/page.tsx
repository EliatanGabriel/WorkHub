import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2, Star, Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getKnowledgeNoteById } from "@/modules/knowledge/service";
import { archiveKnowledgeNoteAction, deleteKnowledgeNoteAction, toggleKnowledgeFavoriteAction } from "@/modules/knowledge/actions";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { formatDateTime } from "@/lib/dates";

export default async function KnowledgeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getKnowledgeNoteById(id);
  if (!data) notFound();
  const { note, project, category } = data;
  const noteAttachments = await listAttachments("note", note.id);
  const fav = toggleKnowledgeFavoriteAction.bind(null, note.id, !note.isFavorite);
  const arch = archiveKnowledgeNoteAction.bind(null, note.id);
  const del = deleteKnowledgeNoteAction.bind(null, note.id);
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">{note.title}{note.isFavorite && <Star className="size-4 fill-current" />}</h1><p className="text-sm text-muted-foreground">{project ? <Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : "Sem projeto"} · {category?.name ?? "Sem categoria"} · Atualizado {formatDateTime(note.updatedAt)}</p><div className="flex gap-1 mt-2">{(note.tags as string[]).map(t=><Badge key={t} variant="outline">{t}</Badge>)}</div></div>
        <div className="flex gap-2"><form action={fav}><Button type="submit" variant="outline"><Star className="size-4" />Favorito</Button></form><Button variant="outline" render={<Link href={`/knowledge/${note.id}/edit`} />}><Pencil className="size-4" />Editar</Button><form action={arch}><Button type="submit" variant="outline" disabled={!!note.archivedAt}><Archive className="size-4" />Arquivar</Button></form><form action={del}><Button type="submit" variant="destructive"><Trash2 className="size-4" />Excluir</Button></form></div></div>
      <Card><CardHeader><CardTitle>Conteúdo</CardTitle></CardHeader><CardContent><pre className="whitespace-pre-wrap text-sm font-sans leading-6">{note.content || "Sem conteúdo."}</pre></CardContent></Card>
      <AttachmentsPanel entityType="note" entityId={note.id} attachments={noteAttachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
    </div>
  );
}
