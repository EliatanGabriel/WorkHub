import Link from "next/link";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listInboxItems } from "@/modules/inbox/service";
import { createInboxItemAction, setInboxStatusAction, convertInboxItemAction } from "@/modules/inbox/actions";
import { listProjects } from "@/modules/projects/service";
import { formatDate } from "@/lib/dates";

const KIND_LABELS: Record<string, string> = { IDEA: "Ideia", TASK: "Tarefa", REMINDER: "Lembrete", NOTE: "Nota" };
const STATUS_LABELS: Record<string, string> = { NEW: "Novo", PROCESSED: "Processado", DISCARDED: "Descartado" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [items, projects] = await Promise.all([listInboxItems({ status: sp.status }), listProjects()]);
  const activeStatus = sp.status ?? "NEW";
  return (
    <div className="space-y-6">
      <TutorialHint
        id="inbox"
        title="Como usar Caixa de Entrada"
        steps={[
          { title: "Capturar", description: "Digite uma ideia e pressione Enter para capturar rapidamente." },
          { title: "Converter", description: "Transforme itens capturados em tarefas, demandas ou notas." },
          { title: "Organizar", description: "Processe a caixa de entrada regularmente para manter a organização." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Caixa de entrada</h1><p className="text-sm text-muted-foreground">Capture ideias rapidamente e converta em tarefas, demandas ou notas.</p></div>

      <Card><CardHeader><CardTitle>Captura rápida</CardTitle></CardHeader><CardContent>
        <form action={createInboxItemAction} className="grid gap-3 md:grid-cols-[140px_1fr_auto]">
          <select name="kind" aria-label="Tipo" className="h-9 rounded-md border bg-background px-3 text-sm">
            <option value="NOTE">Nota</option><option value="IDEA">Ideia</option><option value="TASK">Tarefa</option><option value="REMINDER">Lembrete</option>
          </select>
          <Input name="title" placeholder="O que você quer capturar?" required minLength={2} data-testid="inbox-title" />
          <Button type="submit" data-testid="inbox-submit">Capturar</Button>
          <Textarea name="content" placeholder="Detalhes (opcional)" className="md:col-span-2" rows={2} />
          <div className="flex gap-2"><select name="projectId" aria-label="Projeto" className="h-9 flex-1 rounded-md border bg-background px-3 text-sm"><option value="">Sem projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Input name="dueDate" type="date" aria-label="Prazo" className="w-40" /></div>
        </form>
      </CardContent></Card>

      <div className="flex flex-wrap gap-2">
        {(["NEW", "PROCESSED", "DISCARDED"] as const).map((s) => <Button key={s} variant={activeStatus === s ? "default" : "outline"} size="sm" render={<Link href={`/inbox?status=${s}`} />}>{STATUS_LABELS[s]}</Button>)}
      </div>

      <Card><CardHeader><CardTitle>Itens ({items.length})</CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Tipo</TableHead><TableHead>Projeto</TableHead><TableHead>Prazo</TableHead><TableHead>Status</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader>
        <TableBody>{items.map((item) => {
          const convertTask = convertInboxItemAction.bind(null, item.id, "task");
          const convertDemand = convertInboxItemAction.bind(null, item.id, "demand");
          const convertNote = convertInboxItemAction.bind(null, item.id, "note");
          const discard = setInboxStatusAction.bind(null, item.id, "DISCARDED");
          return <TableRow key={item.id}><TableCell className="font-medium">{item.title}{item.content && <p className="line-clamp-1 text-xs text-muted-foreground">{item.content}</p>}</TableCell>
            <TableCell><Badge variant="secondary">{KIND_LABELS[item.kind]}</Badge></TableCell>
            <TableCell>{projects.find((p) => p.id === item.projectId)?.name ?? "—"}</TableCell>
            <TableCell>{formatDate(item.dueDate)}</TableCell>
            <TableCell><Badge variant={item.status === "NEW" ? "default" : item.status === "PROCESSED" ? "secondary" : "outline"}>{STATUS_LABELS[item.status]}</Badge></TableCell>
            <TableCell><div className="flex flex-wrap gap-1">
              {item.status === "NEW" && <><form action={convertTask}><Button type="submit" size="sm" variant="secondary">Tarefa</Button></form><form action={convertDemand}><Button type="submit" size="sm" variant="secondary">Demanda</Button></form><form action={convertNote}><Button type="submit" size="sm" variant="secondary">Nota</Button></form><form action={discard}><Button type="submit" size="sm" variant="ghost">Descartar</Button></form></>}
              {item.convertedEntityId && <Link className="text-sm text-primary hover:underline" href={`/${item.convertedEntityType === "task" ? "tasks" : item.convertedEntityType === "demand" ? "demands" : "knowledge"}/${item.convertedEntityId}`}>Ver registro</Link>}
            </div></TableCell></TableRow>;
        })}
        {items.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhum item nesta visão.</TableCell></TableRow>}
        </TableBody>
      </Table></div></CardContent></Card>
    </div>
  );
}
