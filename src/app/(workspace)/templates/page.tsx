import { LayoutTemplate } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { listTemplates } from "@/modules/templates/service";
import { createTemplateAction, deleteTemplateAction, duplicateTemplateAction, instantiateTemplateAction } from "@/modules/templates/actions";
import { listProjects } from "@/modules/projects/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { TemplateForm } from "@/components/templates/template-form";
import { TemplateView, type TemplateRow } from "@/components/templates/template-view";

export default async function TemplatesPage() {
  const [templates, projects] = await Promise.all([listTemplates(), listProjects()]);

  const rows: TemplateRow[] = templates.map((t) => ({
    id: t.id, kind: t.kind, name: t.name, description: t.description,
    payload: JSON.stringify(t.payload ?? {}, null, 2),
    createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-5">
      <TutorialHint
        id="templates"
        title="Como usar Modelos"
        steps={[
          { title: "Criar modelo", description: "Selecione o tipo, dê um nome e preencha o payload JSON com a estrutura desejada." },
          { title: "Instanciar", description: "Use um modelo existente para criar projetos, demandas ou checklists automaticamente." },
          { title: "Gerenciar", description: "Edite, duplique ou exclua modelos para manter a organização." },
        ]}
      />

      {/* Cabeçalho */}
      <header>
        <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><LayoutTemplate className="size-5" /></span><h1 className="text-2xl font-semibold tracking-tight">Modelos</h1></div>
        <p className="mt-1 text-sm text-muted-foreground">Reutilize estruturas de projetos, demandas, testes e checklists.</p>
      </header>

      {/* Cartão de criação — Novo modelo */}
      <section id="novo-modelo" className="scroll-mt-24" aria-label="Novo modelo">
        <Card><CardContent className="pt-4"><h2 className="mb-3 text-base font-medium">Novo modelo</h2><TemplateForm mode="create" action={createTemplateAction} submitLabel="Criar modelo" cancelHref="/templates" /></CardContent></Card>
      </section>

      {/* Listagem de modelos cadastrados */}
      <section id="lista" aria-label="Modelos cadastrados"><Card><CardContent className="pt-4"><TemplateView rows={rows} deleteTemplateAction={deleteTemplateAction} duplicateTemplateAction={duplicateTemplateAction} instantiateTemplateAction={instantiateTemplateAction} projects={projects.map((p) => ({ id: p.id, name: p.name }))} newTemplateHref="#novo-modelo" /></CardContent></Card></section>
    </div>
  );
}
