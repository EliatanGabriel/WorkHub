"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError, usePlanningAction } from "./planning-ui";
import { FormSelect } from "@/components/shared/form-select";

const PROJECT_TYPES = [
  "Sistema web",
  "Aplicativo mobile",
  "Plataforma SaaS",
  "Site institucional",
  "Site comercial",
  "E-commerce",
  "Sistema interno",
  "Automação",
  "Outro",
];

export function NewProjectPlanningForm({
  action,
}: {
  action: (formData: FormData) => Promise<void>;
}) {
  const { pending, error, run } = usePlanningAction();

  return (
    <form action={(formData) => run(() => action(formData))} className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Informações gerais</CardTitle>
          <CardDescription>Os dados básicos aparecem nos cards, relatórios e módulos integrados.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormSection title="Identificação" description="Nome, identificador único e categoria.">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Nome do projeto" htmlFor="name" required>
                <Input id="name" name="name" placeholder="Ex.: Sistema de gestão comercial" required maxLength={120} data-testid="planning-project-name" />
              </FormField>
              <FormField label="Identificador" htmlFor="identifier" required hint="A-Z, 0-9, _ ou -. Deve ser único.">
                <Input id="identifier" name="identifier" placeholder="GESTAO_COM" required maxLength={20} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Categoria" htmlFor="category">
                <Input id="category" name="category" placeholder="Ex.: Produto interno" maxLength={80} />
              </FormField>
              <FormField label="Status" htmlFor="status">
                <FormSelect id="status" name="status" defaultValue="not_started" ariaLabel="Status" options={[
                  { value: "not_started", label: "Em planejamento" },
                  { value: "active", label: "Em desenvolvimento" },
                  { value: "paused", label: "Pausado" },
                  { value: "completed", label: "Concluído" },
                  { value: "archived", label: "Arquivado" },
                ]} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Tipo de projeto" htmlFor="projectType">
                <FormSelect id="projectType" name="projectType" defaultValue="" ariaLabel="Tipo de projeto" options={[{ value: "", label: "Não informado" }, ...PROJECT_TYPES.map((type) => ({ value: type, label: type }))]} />
              </FormField>
              <FormField label="Modelo de negócio" htmlFor="businessModel">
                <Input id="businessModel" name="businessModel" placeholder="Ex.: Assinatura mensal" maxLength={160} />
              </FormField>
            </div>
          </FormSection>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>A ideia</CardTitle>
          <CardDescription>Registre o contexto que originou o projeto.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormSection title="Descrição e objetivos" description="Quanto mais claro o contexto, mais útil será o planejamento.">
            <FormField label="Descrição da ideia" htmlFor="description">
              <Textarea id="description" name="description" rows={3} placeholder="A ideia em uma ou duas frases…" maxLength={2000} />
            </FormField>
            <FormField label="Problema que pretende resolver" htmlFor="problem">
              <Textarea id="problem" name="problem" rows={2} placeholder="Qual dor ou lacuna este projeto resolve?" maxLength={3000} />
            </FormField>
            <FormField label="Objetivo principal" htmlFor="mainObjective">
              <Textarea id="mainObjective" name="mainObjective" rows={2} placeholder="Qual é o resultado principal?" maxLength={3000} />
            </FormField>
            <FormField label="Público-alvo" htmlFor="targetAudience">
              <Textarea id="targetAudience" name="targetAudience" rows={2} placeholder="Quem será beneficiado?" maxLength={2000} />
            </FormField>
          </FormSection>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contexto adicional</CardTitle>
          <CardDescription>Campos opcionais compatíveis com os outros módulos do WorkHub.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormSection title="Período e observações" description="Preencha se já houver datas ou links importantes.">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Data de início" htmlFor="startDate">
                <Input id="startDate" name="startDate" type="date" />
              </FormField>
              <FormField label="Previsão de conclusão" htmlFor="endDate">
                <Input id="endDate" name="endDate" type="date" />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Link 1" htmlFor="link1">
                <Input id="link1" name="link1" placeholder="https://..." />
              </FormField>
              <FormField label="Link 2" htmlFor="link2">
                <Input id="link2" name="link2" placeholder="https://..." />
              </FormField>
              <FormField label="Link 3" htmlFor="link3">
                <Input id="link3" name="link3" placeholder="https://..." />
              </FormField>
            </div>
            <FormField label="Observações gerais" htmlFor="notes">
              <Textarea id="notes" name="notes" rows={3} placeholder="Notas, restrições iniciais ou referências..." maxLength={5000} />
            </FormField>
            <input type="hidden" name="technologies" value="" />
          </FormSection>
        </CardContent>
      </Card>

      <FormError message={error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={pending} data-testid="planning-project-submit">
          {pending ? "Criando..." : "Criar projeto e abrir planejamento"}
        </Button>
      </div>
      <FormFooter cancelHref="/projects/planning">{null}</FormFooter>
    </form>
  );
}
