import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LayoutTemplate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getTemplateById } from "@/modules/templates/service";
import { updateTemplateAction } from "@/modules/templates/actions";
import { formatDateTime } from "@/lib/dates";
import { TemplateForm } from "@/components/templates/template-form";
import { KIND_LABELS } from "@/components/templates/template-form";

export default async function TemplateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const template = await getTemplateById(id);
  if (!template) notFound();
  const payload = JSON.stringify(template.payload ?? {}, null, 2);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><Button variant="ghost" size="sm" render={<Link href="/templates" />} className="px-2 text-muted-foreground"><ArrowLeft className="size-4" /> Voltar</Button></div>
      <header><div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><LayoutTemplate className="size-5" /></span><h1 className="text-2xl font-semibold tracking-tight">{template.name}</h1><Badge variant="secondary">{KIND_LABELS[template.kind] ?? template.kind}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{template.description || "Sem descrição."}</p><p className="mt-1 text-xs text-muted-foreground">Criado {formatDateTime(template.createdAt)} · Atualizado {formatDateTime(template.updatedAt)}</p></header>
      <Card><CardContent className="pt-4"><TemplateForm mode="edit" action={updateTemplateAction} submitLabel="Salvar" cancelHref="/templates" template={{ id: template.id, kind: template.kind, name: template.name, description: template.description, payload }} /></CardContent></Card>
    </div>
  );
}
