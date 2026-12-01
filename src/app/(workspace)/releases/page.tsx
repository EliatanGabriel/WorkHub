import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { listProjects } from "@/modules/projects/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { listReleases } from "@/modules/releases/service";
import { addReleaseChecklistAction, createReleaseAction, deleteReleaseAction, deleteReleaseChecklistAction, toggleReleaseChecklistAction } from "@/modules/releases/actions";
import { formatDate } from "@/lib/dates";

const STATUS_LABELS: Record<string, string> = { PLANNED: "Planejada", IN_PROGRESS: "Em andamento", RELEASED: "Lançada", CANCELLED: "Cancelada" };

export default async function ReleasesPage() {
  const [releases, projects] = await Promise.all([listReleases(), listProjects()]);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="releases"
        title="Como usar Versões"
        steps={[
          { title: "Criar versão", description: "Defina nome, projeto, data de lançamento e changelog." },
          { title: "Checklist", description: "Adicione itens de checklist para validar a release." },
          { title: "Acompanhar", description: "Monitore o status de cada versão (planejada, em andamento, concluída)." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Versões e releases</h1><p className="text-sm text-muted-foreground">Planeje entregas, acompanhe checklists e registre changelogs.</p></div>

      <Card><CardHeader><CardTitle>Nova versão</CardTitle></CardHeader><CardContent><form action={createReleaseAction} className="grid gap-2 md:grid-cols-5">
        <select name="projectId" required aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Input name="name" placeholder="Nome da versão" required />
        <Input name="number" placeholder="Número (1.0.0)" />
        <select name="status" aria-label="Status" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="PLANNED">Planejada</option><option value="IN_PROGRESS">Em andamento</option><option value="RELEASED">Lançada</option><option value="CANCELLED">Cancelada</option></select>
        <Input name="targetDate" type="date" aria-label="Data alvo" />
        <Input name="description" placeholder="Descrição" className="md:col-span-2" />
        <Textarea name="changelog" placeholder="Changelog" className="md:col-span-2" rows={2} />
        <Button type="submit">Criar versão</Button>
      </form></CardContent></Card>

      <div className="grid gap-4 lg:grid-cols-2">{releases.map(({ version, project, checklist }) => {
        const done = checklist.filter((c) => c.done).length;
        return <Card key={version.id}><CardHeader><CardTitle className="flex flex-wrap items-center gap-2"><span>{version.number ? `${version.number} — ` : ""}{version.name}</span><Badge variant={version.status === "RELEASED" ? "default" : version.status === "CANCELLED" ? "outline" : "secondary"}>{STATUS_LABELS[version.status]}</Badge></CardTitle><p className="text-xs text-muted-foreground">{project?.name ?? "—"} · Alvo: {formatDate(version.targetDate)}{version.releasedAt && ` · Lançada em ${formatDate(version.releasedAt)}`}</p></CardHeader>
          <CardContent className="space-y-3">
            {version.description && <p className="text-sm">{version.description}</p>}
            {version.changelog && <div><p className="text-xs font-medium text-muted-foreground">Changelog</p><pre className="whitespace-pre-wrap text-sm">{version.changelog}</pre></div>}
            <div><p className="text-xs font-medium text-muted-foreground">Checklist ({done}/{checklist.length})</p>
              {checklist.map((item) => <div key={item.id} className="flex items-center gap-2 text-sm"><form action={toggleReleaseChecklistAction.bind(null, item.id, !item.done)}><button type="submit" className={`size-4 rounded border ${item.done ? "bg-primary" : ""}`} aria-label={`Alternar ${item.title}`} /></form><span className={`flex-1 ${item.done ? "line-through text-muted-foreground" : ""}`}>{item.title}</span><form action={deleteReleaseChecklistAction.bind(null, item.id)}><Button type="submit" size="sm" variant="ghost">×</Button></form></div>)}
              <form action={addReleaseChecklistAction} className="mt-2 flex gap-2"><input type="hidden" name="versionId" value={version.id} /><Input name="title" placeholder="Novo item" required /><Button type="submit" size="sm">Adicionar</Button></form>
            </div>
            <form action={deleteReleaseAction.bind(null, version.id)}><Button type="submit" size="sm" variant="destructive">Excluir versão</Button></form>
          </CardContent></Card>;
      })}</div>
      {releases.length === 0 && <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhuma versão cadastrada.</CardContent></Card>}
    </div>
  );
}
