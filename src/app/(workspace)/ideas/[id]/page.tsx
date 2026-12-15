import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Star, Archive, ArchiveRestore, ArrowLeft, FolderKanban, Calendar, Clock, Lightbulb, CheckCircle2, XCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Markdown } from "@/components/shared/markdown";
import { StatusBadge } from "@/components/ideas/idea-view";
import { DeleteIdeaButton } from "@/components/ideas/delete-idea-button";
import { getIdeaById, ideaOriginMarker } from "@/modules/ideas/service";
import { archiveIdeaAction, convertIdeaAction, deleteIdeaAction, setIdeaStatusAction, toggleIdeaFavoriteAction, unarchiveIdeaAction } from "@/modules/ideas/actions";
import { findDemandByTechnicalMarker } from "@/modules/demands/service";
import { demandHref, DEMAND_TYPE_LABELS } from "@/lib/demands";
import { FormSelect } from "@/components/shared/form-select";
import { formatDate, formatDateTime } from "@/lib/dates";

const PRIORITY_LABELS = { BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta" } as const;

export default async function IdeaDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ error?: string; saved?: string }> }) {
  const { id } = await params;
  const sp = (await searchParams) ?? {};
  const data = await getIdeaById(id);
  if (!data) notFound();
  const { idea, project } = data;
  const tags = Array.isArray(idea.tags) ? idea.tags : [];
  const fav = toggleIdeaFavoriteAction.bind(null, idea.id, !idea.isFavorite);
  const arch = archiveIdeaAction.bind(null, idea.id);
  const unarch = unarchiveIdeaAction.bind(null, idea.id);
  const del = deleteIdeaAction.bind(null, idea.id);
  const analyze = setIdeaStatusAction.bind(null, idea.id, "EM_ANALISE");
  const approve = setIdeaStatusAction.bind(null, idea.id, "APROVADA");
  const discard = setIdeaStatusAction.bind(null, idea.id, "DESCARTADA");
  const converted = await findDemandByTechnicalMarker(ideaOriginMarker(idea.id)).catch(() => null);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div><Button variant="ghost" size="sm" render={<Link href="/ideas" />} className="px-2 text-muted-foreground"><ArrowLeft className="size-4" /> Voltar</Button></div>

      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">{idea.title}{idea.isFavorite && <Star className="size-4 shrink-0 fill-amber-400 text-amber-400" />}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={idea.status} />
              <Badge variant="outline">Prioridade {PRIORITY_LABELS[idea.priority]}</Badge>
              {idea.archivedAt && <Badge variant="outline" className="gap-1"><Archive className="size-3" /> Arquivada · {formatDate(idea.archivedAt)}</Badge>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {project ? <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1 hover:underline"><FolderKanban className="size-3.5" />{project.name}</Link> : <span className="inline-flex items-center gap-1"><FolderKanban className="size-3.5" />Sem projeto</span>}
          <span className="inline-flex items-center gap-1"><Calendar className="size-3.5" />Criada {formatDate(idea.createdAt)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Atualizada {formatDateTime(idea.updatedAt)}</span>
        </div>
        {tags.length > 0 && <div className="flex flex-wrap gap-1">{tags.map((t) => <Badge key={t} variant="outline" className="text-[11px]">{t}</Badge>)}</div>}
      </header>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" render={<Link href={`/ideas/${idea.id}/edit`} />}><Pencil className="size-4" /> Editar</Button>
        <form action={fav}><Button type="submit" variant="outline" size="sm"><Star className={`size-4 ${idea.isFavorite ? "fill-amber-400 text-amber-400" : ""}`} /> {idea.isFavorite ? "Remover favorito" : "Favoritar"}</Button></form>
        {idea.status !== "EM_ANALISE" && <form action={analyze}><Button type="submit" variant="outline" size="sm"><Search className="size-4" /> Em análise</Button></form>}
        {idea.status !== "APROVADA" && <form action={approve}><Button type="submit" variant="outline" size="sm"><CheckCircle2 className="size-4" /> Aprovar</Button></form>}
        {idea.status !== "DESCARTADA" && <form action={discard}><Button type="submit" variant="outline" size="sm"><XCircle className="size-4" /> Descartar</Button></form>}
        {idea.archivedAt ? (
          <form action={unarch}><Button type="submit" variant="outline" size="sm"><ArchiveRestore className="size-4" /> Restaurar</Button></form>
        ) : (
          <form action={arch}><Button type="submit" variant="outline" size="sm"><Archive className="size-4" /> Arquivar</Button></form>
        )}
        <DeleteIdeaButton action={del} />
      </div>

      {sp.error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{decodeURIComponent(sp.error)}</p> : null}
      {sp.saved ? <p role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">{decodeURIComponent(sp.saved)}</p> : null}

      <Card>
        <CardHeader><CardTitle className="text-base">Conversão</CardTitle></CardHeader>
        <CardContent>
          {converted ? (
            <p className="text-sm text-muted-foreground">Esta ideia já foi convertida para {DEMAND_TYPE_LABELS[converted.type] ?? converted.type}: <Link href={demandHref(converted)} className="font-medium text-primary hover:underline">abrir registro</Link>.</p>
          ) : (
            <form action={convertIdeaAction.bind(null, idea.id)} className="flex flex-wrap items-end gap-2">
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Converter em</span>
                <FormSelect name="targetType" defaultValue="IMPLEMENTACAO" ariaLabel="Tipo de destino" triggerClassName="h-9 w-48" options={[{ value: "IMPLEMENTACAO", label: "Implementação (demanda)" }, { value: "MELHORIA", label: "Melhoria (demanda)" }, { value: "BUG", label: "Bug" }, { value: "TAREFA", label: "Tarefa (demanda)" }]} />
              </div>
              <Button type="submit" size="sm">Converter em demanda</Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Lightbulb className="size-4" /> Descrição</CardTitle></CardHeader>
        <CardContent>{idea.content ? <Markdown content={idea.content} /> : <p className="text-sm text-muted-foreground">Nenhuma descrição adicionada.</p>}</CardContent>
      </Card>
    </div>
  );
}
