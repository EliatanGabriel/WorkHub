import { LayoutTemplate } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { listTemplates } from "@/modules/templates/service";
import { createTemplateAction, deleteTemplateAction, duplicateTemplateAction, instantiateTemplateAction } from "@/modules/templates/actions";
import { listProjects } from "@/modules/projects/service";
import { listQaPlans } from "@/modules/qa/service";
import { listReleases } from "@/modules/releases/service";
import { TemplateForm } from "@/components/templates/template-form";
import { TemplateView, type TemplateRow } from "@/components/templates/template-view";

export default async function TemplatesPage({ searchParams }: { searchParams?: Promise<{ error?: string; saved?: string }> }) {
  const sp = (await searchParams) ?? {};
  const [templates, projects, qaPlans, releaseRows] = await Promise.all([listTemplates(), listProjects(), listQaPlans().catch(() => []), listReleases().catch(() => [])]);

  const rows: TemplateRow[] = templates.map((t) => ({
    id: t.id, kind: t.kind, name: t.name, description: t.description,
    payload: JSON.stringify(t.payload ?? {}, null, 2),
    createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <header>
        <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><LayoutTemplate className="size-5" /></span><h1 className="text-2xl font-semibold tracking-tight">Modelos</h1></div>
        <p className="mt-1 text-sm text-muted-foreground">Reutilize estruturas de projetos, bugs, testes e checklists.</p>
      </header>

      {sp.error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{decodeURIComponent(sp.error)}</p> : null}
      {sp.saved ? <p role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">{decodeURIComponent(sp.saved)}</p> : null}

      {/* Cartão de criação — Novo modelo */}
      <section id="novo-modelo" className="scroll-mt-24" aria-label="Novo modelo">
        <Card><CardContent className="pt-4"><h2 className="mb-3 text-base font-medium">Novo modelo</h2><TemplateForm mode="create" action={createTemplateAction} submitLabel="Criar modelo" cancelHref="/templates" /></CardContent></Card>
      </section>

      {/* Listagem de modelos cadastrados */}
      <section id="lista" aria-label="Modelos cadastrados"><Card><CardContent className="pt-4"><TemplateView rows={rows} deleteTemplateAction={deleteTemplateAction} duplicateTemplateAction={duplicateTemplateAction} instantiateTemplateAction={instantiateTemplateAction} projects={projects.map((p) => ({ id: p.id, name: p.name }))} plans={qaPlans.map(({ plan }) => ({ id: plan.id, name: plan.name }))} versions={releaseRows.map(({ version }) => ({ id: version.id, name: version.number ? `${version.number} — ${version.name}` : version.name }))} newTemplateHref="#novo-modelo" /></CardContent></Card></section>
    </div>
  );
}
