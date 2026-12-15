/** Normaliza nomes de etapas para comparação (sem acentos, espaços ou pontuação). */
export function normalizeWorkflowName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export type WorkflowStageLike = { id: string; name: string };

/**
 * Coluna efetiva de um bug no board por workflows:
 * 1) etapa atribuída, se estiver entre as colunas do board;
 * 2) correspondência pelo nome do status efetivo (fallback legado);
 * 3) primeira etapa.
 * Etapas de outro projeto não são interpretadas como deste board (passo 1 exige match no conjunto).
 */
export function resolveWorkflowStageId(
  bug: { workflowStageId?: string | null; status: string },
  stages: readonly WorkflowStageLike[],
  statusLabelFor: (status: string) => string,
): string {
  if (!stages.length) return "";
  if (bug.workflowStageId && stages.some((s) => s.id === bug.workflowStageId)) return bug.workflowStageId;
  const wanted = normalizeWorkflowName(statusLabelFor(bug.status));
  const byName = stages.find((s) => normalizeWorkflowName(s.name) === wanted);
  return byName?.id ?? stages[0].id;
}
