import { describe, expect, it } from "vitest";
import { normalizeWorkflowName, resolveWorkflowStageId } from "@/lib/workflows";

const stages = [
  { id: "s1", name: "Triagem" },
  { id: "s2", name: "Em análise" },
  { id: "s3", name: "Concluído" },
];

describe("resolveWorkflowStageId", () => {
  it("usa a etapa atribuída quando está entre as colunas do board", () => {
    expect(resolveWorkflowStageId({ workflowStageId: "s2", status: "A_FAZER" }, stages, (s) => s)).toBe("s2");
  });

  it("ignora etapa de outro projeto (fora do board) e cai para o match por nome/status", () => {
    // status BACKLOG -> label "Aberto" não casa com Triagem/Em análise/Concluído -> primeira etapa
    expect(resolveWorkflowStageId({ workflowStageId: "other-project-stage", status: "BACKLOG" }, stages, () => "Aberto")).toBe("s1");
    // match por nome normalizado (acentos/caixa)
    expect(resolveWorkflowStageId({ workflowStageId: "other", status: "X" }, stages, () => "em analise")).toBe("s2");
  });

  it("sem etapas retorna vazio", () => {
    expect(resolveWorkflowStageId({ workflowStageId: "s1", status: "A_FAZER" }, [], (s) => s)).toBe("");
  });

  it("normalizeWorkflowName ignora acentos e pontuação", () => {
    expect(normalizeWorkflowName("Em Análise!")).toBe("emanalise");
    expect(normalizeWorkflowName("  Triagem  ")).toBe("triagem");
  });
});
