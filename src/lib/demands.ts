export const DEMAND_TYPE_LABELS: Record<string, string> = {
  BUG: "Bug",
  MELHORIA: "Melhoria",
  IMPLEMENTACAO: "Implementação",
  TAREFA: "Tarefa",
};

/** Destino correto por tipo: BUG vai para o fluxo de bugs; demais tipos têm página própria. */
export function demandHref(demand: { id: string; type?: string }): string {
  return demand.type === "BUG" ? `/bugs/${demand.id}` : `/demands/${demand.id}`;
}
