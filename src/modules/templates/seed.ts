import { db } from "@/lib/db/client";
import { templates } from "@/lib/db/schema";

const DEFAULT_DEMAND_TEMPLATES = [
  {
    kind: "DEMAND",
    name: "Bug Report",
    description: "Template para reportar bugs",
    payload: JSON.stringify({
      title: "Bug: [descrição curta]",
      description: "## Descrição\n\n## Passos para reproduzir\n1. \n2. \n3. \n\n## Comportamento esperado\n\n## Comportamento atual\n\n## Ambiente\n- Navegador:\n- OS:\n- Versão:",
      type: "BUG",
      priority: "ALTA",
    }),
  },
  {
    kind: "DEMAND",
    name: "Feature Request",
    description: "Template para solicitar funcionalidade",
    payload: JSON.stringify({
      title: "Feature: [nome da funcionalidade]",
      description: "## Motivação\n\n## Descrição da solução\n\n## Critérios de aceite\n- [ ] \n- [ ] \n\n## Alternativas consideradas",
      type: "IMPLEMENTACAO",
      priority: "MEDIA",
    }),
  },
  {
    kind: "DEMAND",
    name: "Melhoria",
    description: "Template para melhorias",
    payload: JSON.stringify({
      title: "Melhoria: [descrição]",
      description: "## Contexto\n\n## Proposta\n\n## Impacto esperado",
      type: "MELHORIA",
      priority: "MEDIA",
    }),
  },
  {
    kind: "CHECKLIST",
    name: "Checklist de Release",
    description: "Checklist padrão para releases",
    payload: JSON.stringify([
      { title: "Testes unitários passando", done: false },
      { title: "Testes de integração passando", done: false },
      { title: "Code review aprovado", done: false },
      { title: "Documentação atualizada", done: false },
      { title: "Changelog atualizado", done: false },
      { title: "Deploy em staging", done: false },
      { title: "Smoke test em staging", done: false },
    ]),
  },
  {
    kind: "CHECKLIST",
    name: "Checklist de PR",
    description: "Checklist padrão para pull requests",
    payload: JSON.stringify([
      { title: "Código segue padrões do projeto", done: false },
      { title: "Testes adicionados/atualizados", done: false },
      { title: "Documentação atualizada", done: false },
      { title: "Sem console.log esquecidos", done: false },
      { title: "Build passa localmente", done: false },
    ]),
  },
];

export async function seedDefaultTemplates() {
  const existing = await db.select().from(templates);
  const existingNames = new Set(existing.map((t) => t.name));

  for (const tmpl of DEFAULT_DEMAND_TEMPLATES) {
    if (!existingNames.has(tmpl.name)) {
      await db.insert(templates).values({
        id: `tmpl-${tmpl.kind.toLowerCase()}-${tmpl.name.toLowerCase().replace(/\s+/g, "-")}`,
        kind: tmpl.kind as "PROJECT" | "DEMAND" | "TEST_PLAN" | "TEST_CASE" | "CHECKLIST",
        name: tmpl.name,
        description: tmpl.description,
        payload: JSON.parse(tmpl.payload),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }
}
