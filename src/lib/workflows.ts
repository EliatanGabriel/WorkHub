/** Normaliza nomes de etapas para comparação (sem acentos, espaços ou pontuação). */
export function normalizeWorkflowName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}
