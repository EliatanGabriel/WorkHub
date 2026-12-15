import Link from "next/link";
import { StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/shared/form-select";
import { listWorkNotes } from "@/modules/work-notes/service";
import { listProjects } from "@/modules/projects/service";
import { formatDate } from "@/lib/dates";

export default async function NotesPage({ searchParams }: { searchParams?: Promise<{ q?: string; projectId?: string }> }) {
  const sp = (await searchParams) ?? {};
  const [rows, projects] = await Promise.all([
    listWorkNotes({ q: sp.q, projectId: sp.projectId }),
    listProjects().catch(() => []),
  ]);

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><StickyNote className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Notas</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Notas de trabalho capturadas (inclui itens convertidos da caixa de entrada).</p>
      </header>

      <form method="get" className="flex flex-wrap items-end gap-2">
        <div className="min-w-52 flex-1 space-y-1.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Buscar</span>
          <Input name="q" defaultValue={sp.q ?? ""} placeholder="Título ou conteúdo…" aria-label="Buscar notas" />
        </div>
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Projeto</span>
          <FormSelect name="projectId" defaultValue={sp.projectId ?? ""} ariaLabel="Filtrar por projeto" triggerClassName="h-9 w-48" options={[{ value: "", label: "Todos os projetos" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
        </div>
        <Button type="submit" size="sm" variant="secondary">Filtrar</Button>
      </form>

      {rows.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhuma nota encontrada para os filtros selecionados.</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map(({ note, project }) => (
            <Card key={note.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{note.title}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {project ? <Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : "Sem projeto"}
                  {note.category ? ` · ${note.category}` : ""} · {formatDate(note.updatedAt)}
                </p>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-4 text-sm whitespace-pre-wrap text-muted-foreground">{note.content || "Sem conteúdo."}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
