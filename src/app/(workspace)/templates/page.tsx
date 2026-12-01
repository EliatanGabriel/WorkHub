import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { listTemplates } from "@/modules/templates/service";
import { createTemplateAction, deleteTemplateAction, instantiateTemplateAction } from "@/modules/templates/actions";
import { listProjects } from "@/modules/projects/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

const KIND_LABELS: Record<string, string> = { PROJECT: "Projeto", DEMAND: "Demanda", TEST_PLAN: "Plano de teste", TEST_CASE: "Caso de teste", CHECKLIST: "Checklist" };

export default async function TemplatesPage() {
  const [templates, projects] = await Promise.all([listTemplates(), listProjects()]);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="templates"
        title="Como usar Modelos"
        steps={[
          { title: "Criar modelo", description: "Selecione o tipo, dê um nome e preencha o payload JSON com a estrutura desejada." },
          { title: "Instanciar", description: "Use um modelo existente para criar projetos, demandas ou checklists automaticamente." },
          { title: "Gerenciar", description: "Exclua modelos que não são mais necessários para manter a organização." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Modelos</h1><p className="text-sm text-muted-foreground">Reutilize estruturas de projetos, demandas, testes e checklists.</p></div>

      <Card><CardHeader><CardTitle>Novo modelo</CardTitle></CardHeader><CardContent><form action={createTemplateAction} className="grid gap-2 md:grid-cols-4">
        <select name="kind" aria-label="Tipo" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="PROJECT">Projeto</option><option value="DEMAND">Demanda</option><option value="TEST_PLAN">Plano de teste</option><option value="TEST_CASE">Caso de teste</option><option value="CHECKLIST">Checklist</option></select>
        <Input name="name" placeholder="Nome do modelo" required />
        <Input name="description" placeholder="Descrição" className="md:col-span-2" />
        <Textarea name="payload" placeholder='Payload JSON (ex.: {"title":"...","description":"..."})' className="md:col-span-3" rows={2} defaultValue="{}" />
        <Button type="submit">Criar modelo</Button>
      </form></CardContent></Card>

      <div className="grid gap-4 lg:grid-cols-2">{templates.map((template) => {
        const instantiate = instantiateTemplateAction.bind(null, template.id);
        const del = deleteTemplateAction.bind(null, template.id);
        return <Card key={template.id}><CardHeader><CardTitle className="flex items-center gap-2"><span>{template.name}</span><Badge variant="secondary">{KIND_LABELS[template.kind]}</Badge></CardTitle>{template.description && <p className="text-sm text-muted-foreground">{template.description}</p>}</CardHeader>
          <CardContent className="space-y-3"><pre className="overflow-x-auto rounded-md bg-muted p-2 text-xs">{JSON.stringify(template.payload, null, 2)}</pre>
            <form action={instantiate} className="grid gap-2 md:grid-cols-3"><Input name="title" placeholder="Título (opcional)" /><select name="projectId" aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Projeto do payload</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Button type="submit">Usar modelo</Button></form>
            <form action={del}><Button type="submit" size="sm" variant="destructive">Excluir</Button></form>
          </CardContent></Card>;
      })}</div>
      {templates.length === 0 && <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhum modelo cadastrado.</CardContent></Card>}
    </div>
  );
}
