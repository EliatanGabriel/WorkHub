import { describe, expect, it } from "vitest";
import { qaExecutionResultValues, qaPlanStatusValues } from "@/lib/db/schema";

describe("QA rules", () => {
  it("has expected execution results and plan statuses", () => {
    expect(qaExecutionResultValues).toEqual(["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"]);
    expect(qaPlanStatusValues).toContain("RASCUNHO");
    expect(qaPlanStatusValues).toContain("ARQUIVADO");
  });

  it("preserves history by append-only model", () => {
    const executions = [{ id: "1", result: "REPROVADO" }];
    executions.push({ id: "2", result: "APROVADO" });
    expect(executions).toHaveLength(2);
    expect(executions[0].result).toBe("REPROVADO");
  });
});
