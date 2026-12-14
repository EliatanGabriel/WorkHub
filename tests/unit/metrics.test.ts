import { describe, expect, it } from "vitest";
import {
  bucketizePriorities,
  isBugOpenEffective,
  isDemandOpen,
  resolvePeriod,
} from "@/modules/metrics/service";

describe("bucketizePriorities", () => {
  it("includes URGENTE first with its label and zero-fills known buckets", () => {
    const buckets = bucketizePriorities({ URGENTE: 2, ALTA: 1 });
    expect(buckets.map((b) => b.key)).toEqual(["URGENTE", "CRITICA", "ALTA", "MEDIA", "BAIXA"]);
    expect(buckets[0]).toEqual({ key: "URGENTE", label: "Urgente", count: 2 });
    expect(buckets.find((b) => b.key === "MEDIA")?.count).toBe(0);
  });

  it("aggregates null/legacy unknown priorities instead of dropping them", () => {
    const buckets = bucketizePriorities({ ALTA: 1, LEGACY_X: 3, UNKNOWN: 2 });
    const unknown = buckets.at(-1);
    expect(unknown).toEqual({ key: "UNKNOWN", label: "Sem prioridade", count: 5 });
    const total = buckets.reduce((sum, b) => sum + b.count, 0);
    expect(total).toBe(6);
  });
});

describe("canonical open definitions", () => {
  it("demandas abertas excluem somente CONCLUIDA/CANCELADA", () => {
    expect(isDemandOpen("BACKLOG")).toBe(true);
    expect(isDemandOpen("EM_ANDAMENTO")).toBe(true);
    expect(isDemandOpen("CONCLUIDA")).toBe(false);
    expect(isDemandOpen("CANCELADA")).toBe(false);
  });

  it("bug aberto usa o status efetivo (detalhe tem prioridade)", () => {
    expect(isBugOpenEffective("BACKLOG", null)).toBe(true);
    expect(isBugOpenEffective("BACKLOG", "FECHADO")).toBe(false);
    expect(isBugOpenEffective("EM_ANDAMENTO", "ABERTO")).toBe(true);
    expect(isBugOpenEffective("CONCLUIDA", null)).toBe(false); // sem detalhes, legado encerrado
    expect(isBugOpenEffective("CONCLUIDA", "CORRIGIDO")).toBe(true); // com detalhes, CORRIGIDO ainda é aberto
    expect(isBugOpenEffective("CANCELADA", null)).toBe(false); // FECHADO via kanbanStatus
  });
});

describe("resolvePeriod", () => {
  const now = new Date("2026-06-15T15:00:00Z"); // 12:00 em America/Sao_Paulo

  it("7d começa 6 dias antes de hoje (SP)", () => {
    const p = resolvePeriod("7d", { now });
    expect(p.fromKey).toBe("2026-06-09");
    expect(p.toKey).toBe("2026-06-15");
    expect(p.start?.toISOString()).toBe("2026-06-09T03:00:00.000Z");
    expect(p.endExclusive?.toISOString()).toBe("2026-06-16T03:00:00.000Z");
  });

  it("today/thisMonth/thisYear/all", () => {
    expect(resolvePeriod("today", { now }).fromKey).toBe("2026-06-15");
    expect(resolvePeriod("thisMonth", { now }).fromKey).toBe("2026-06-01");
    expect(resolvePeriod("thisYear", { now }).fromKey).toBe("2026-01-01");
    const all = resolvePeriod("all", { now });
    expect(all.start).toBeNull();
    expect(all.endExclusive).toBeNull();
  });

  it("custom troca os limites quando invertidos", () => {
    const p = resolvePeriod("custom", { now, fromKey: "2026-06-10", toKey: "2026-06-01" });
    expect(p.fromKey).toBe("2026-06-01");
    expect(p.toKey).toBe("2026-06-10");
  });
});
