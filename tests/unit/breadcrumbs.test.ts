import { describe, expect, it } from "vitest";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";

const UUID = "0e994d3-452b-4cef-9587-f81578bfeff1";

describe("buildBreadcrumbs", () => {
  it("never exposes UUIDs as labels", () => {
    const crumbs = buildBreadcrumbs(`/projects/${UUID}`);
    expect(crumbs.map((c) => c.label)).not.toContain(UUID);
    expect(crumbs.at(-1)?.label).toBe("Detalhes");
  });

  it("labels QA execution with a friendly trail", () => {
    const crumbs = buildBreadcrumbs(`/qa/cases/${UUID}/execute`);
    expect(crumbs.map((c) => c.label)).toEqual(["QA", "Casos de teste", "Executar teste"]);
  });

  it("labels work activity", () => {
    expect(buildBreadcrumbs("/work/activity").map((c) => c.label)).toEqual(["Trabalho", "Atividades"]);
  });

  it("labels planning detail without the id", () => {
    const crumbs = buildBreadcrumbs(`/projects/planning/${UUID}`);
    expect(crumbs.map((c) => c.label)).toEqual(["Projetos", "Planejamento", "Detalhes do projeto"]);
    expect(crumbs.at(-1)?.href).toBe(`/projects/planning/${UUID}`);
  });

  it("keeps intermediate crumbs navigable", () => {
    const crumbs = buildBreadcrumbs(`/tasks/${UUID}/edit`);
    expect(crumbs[0]).toEqual({ label: "Tarefas", href: "/tasks" });
    expect(crumbs.at(-1)?.label).toBe("Editar");
  });

  it("falls back to Dashboard at root", () => {
    expect(buildBreadcrumbs("/")).toEqual([{ label: "Dashboard", href: "/dashboard" }]);
    expect(buildBreadcrumbs("/dashboard").map((c) => c.label)).toEqual(["Dashboard"]);
  });
});
