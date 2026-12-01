import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listBugs, getBugSummary } from "@/modules/bugs/service";
import { updateBugAction } from "@/modules/bugs/actions";
import { listReleases } from "@/modules/releases/service";
import { listProjects } from "@/modules/projects/service";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

const SEVERITY_LABELS: Record<string, string> = { LOW: "Baixa", MEDIUM: "Média", HIGH: "Alta", CRITICAL: "Crítica" };
const STATUS_LABELS: Record<string, string> = { BACKLOG: "Backlog", A_FAZER: "A fazer", EM_ANDAMENTO: "Em andamento", EM_REVISAO: "Em revisão", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" };

export default async function BugsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [bugs, summary, releases, projects] = await Promise.all([
    listBugs({ severity: sp.severity, status: sp.status, projectId: sp.projectId }),
    getBugSummary(), listReleases(), listProjects(),
  ]);
  const open = summary.filter((s) => s.status !== "CONCLUIDA" && s.status !== "CANCELADA").reduce((acc, s) => acc + s.count, 0);
  const critical = summary.filter((s) => s.severity === "CRITICAL" && s.status !== "CONCLUIDA").reduce((acc, s) => acc + s.count, 0);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="bugs"
        title="Como usar Bugs"
        steps={[
          { title: "Registrar bug", description: "Bugs são criados a partir de falhas em execuções de QA. Acesse QA > Executar para registrar." },
          { title: "Filtrar", description: "Use os filtros de severidade e status para encontrar bugs específicos." },
          { title: "Acompanhar", description: "Atualize o status do bug conforme ele avança no ciclo de correção." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Bugs</h1><p className="text-sm text-muted-foreground">Gestão avançada de defeitos com severidade, versionamento e histórico de reabertura.</p></div>
      <div className="grid gap-4 md:grid-cols-2"><Card><CardContent className="pt-6"><p className="text-3xl font-semibold">{open}</p><p className="text-sm text-muted-foreground">bugs abertos</p></CardContent></Card><Card><CardContent className="pt-6"><p className="text-3xl font-semibold">{critical}</p><p className="text-sm text-muted-foreground">críticos em aberto</p></CardContent></Card></div>

      <Card><CardHeader><CardTitle>Filtros</CardTitle></CardHeader><CardContent><form className="flex flex-wrap gap-2">
        <select name="severity" aria-label="Severidade" defaultValue={sp.severity ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Severidade</option>{Object.entries(SEVERITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="status" aria-label="Status" defaultValue={sp.status ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Status</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="projectId" aria-label="Projeto" defaultValue={sp.projectId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Button type="submit" size="sm" variant="secondary">Filtrar</Button>
      </form></CardContent></Card>

      <Card><CardHeader><CardTitle>Bugs ({bugs.length})</CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Severidade</TableHead><TableHead>Status</TableHead><TableHead>Versão</TableHead><TableHead>Reaberturas</TableHead><TableHead>Atualização de status</TableHead></TableRow></TableHeader>
        <TableBody>{bugs.map(({ demand, project, history }) => {
          const update = updateBugAction.bind(null, demand.id);
          return <TableRow key={demand.id}><TableCell className="font-medium"><Link href={`/demands/${demand.id}`} className="hover:underline">{demand.title}</Link><p className="text-xs text-muted-foreground">{project?.name ?? "—"} · {formatDate(demand.createdAt)}</p></TableCell>
            <TableCell><Badge variant={demand.severity === "CRITICAL" ? "destructive" : demand.severity === "HIGH" ? "secondary" : "outline"}>{demand.severity ? SEVERITY_LABELS[demand.severity] : "—"}</Badge></TableCell>
            <TableCell>{STATUS_LABELS[demand.status] ?? demand.status}</TableCell>
            <TableCell>{releases.find((r) => r.version.id === demand.versionId)?.version.name ?? "—"}</TableCell>
            <TableCell>{demand.reopenedCount}</TableCell>
            <TableCell><form action={update} className="grid grid-cols-2 gap-1 md:grid-cols-5">
              <select name="severity" aria-label="Severidade" defaultValue={demand.severity ?? "MEDIUM"} className="h-8 rounded-md border bg-background px-2 text-xs">{Object.entries(SEVERITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select name="status" aria-label="Status" defaultValue={demand.status} className="h-8 rounded-md border bg-background px-2 text-xs">{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select name="versionId" aria-label="Versão" defaultValue={demand.versionId ?? ""} className="h-8 rounded-md border bg-background px-2 text-xs"><option value="">Sem versão</option>{releases.map((r) => <option key={r.version.id} value={r.version.id}>{r.version.name}</option>)}</select>
              <Input name="resolutionNotes" placeholder="Notas de resolução" defaultValue={demand.resolutionNotes ?? ""} className="h-8 text-xs" />
              <Button type="submit" size="sm">Salvar</Button>
              {history.length > 0 && <p className="col-span-full text-xs text-muted-foreground">Última alteração: {history[0].action} · {formatDate(history[0].createdAt)}</p>}
            </form></TableCell></TableRow>;
        })}
        {bugs.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhum bug encontrado. Bugs criados a partir de execuções QA aparecem aqui.</TableCell></TableRow>}
        </TableBody>
      </Table></div></CardContent></Card>
    </div>
  );
}
