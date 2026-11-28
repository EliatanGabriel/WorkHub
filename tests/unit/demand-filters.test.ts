import { describe, expect, it } from "vitest";

type Row = { demand: { id: string; status: string; type: string; priority: string; projectId: string | null; title: string; updatedAt: Date; dueDate: Date | null }; project: { id: string; name: string } | null };
function filter(rows: Row[], f: { status?: string; type?: string; priority?: string; projectId?: string; q?: string }) {
  return rows.filter((r) => (!f.status || r.demand.status === f.status) && (!f.type || r.demand.type === f.type) && (!f.priority || r.demand.priority === f.priority) && (!f.projectId || r.demand.projectId === f.projectId) && (!f.q || r.demand.title.toLowerCase().includes(f.q.toLowerCase())));
}

describe("demand filters", () => {
  const rows: Row[] = [
    { demand: { id: "1", status: "BACKLOG", type: "BUG", priority: "ALTA", projectId: "p1", title: "Erro login", updatedAt: new Date(), dueDate: null }, project: { id: "p1", name: "P1" } },
    { demand: { id: "2", status: "CONCLUIDA", type: "TAREFA", priority: "BAIXA", projectId: "p2", title: "Docs", updatedAt: new Date(), dueDate: null }, project: { id: "p2", name: "P2" } },
  ];
  it("filters by status/type/priority/project/search", () => {
    expect(filter(rows, { status: "BACKLOG" })).toHaveLength(1);
    expect(filter(rows, { type: "TAREFA" })[0].demand.id).toBe("2");
    expect(filter(rows, { priority: "ALTA" })[0].demand.id).toBe("1");
    expect(filter(rows, { projectId: "p2" })[0].demand.id).toBe("2");
    expect(filter(rows, { q: "login" })[0].demand.id).toBe("1");
  });
});
