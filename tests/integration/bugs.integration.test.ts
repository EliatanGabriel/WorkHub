import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let bugs: typeof import("@/modules/bugs/service");

beforeAll(async () => {
  freshTestDb("bugs-complete");
  await resetModules();
  const clientMod = await import("@/lib/db/client"); await clientMod.dbReady; db = clientMod.db; await db.$client.execute("PRAGMA foreign_keys = ON");
  schema = await import("@/lib/db/schema");
  bugs = await import("@/modules/bugs/service");
});

afterAll(async () => { const { libsqlClient } = await import("@/lib/db/client"); libsqlClient.close(); });

describe("Bug Management complete (real DB)", () => {
  it("create / read / update / status / comments / filters / QA / delete + persistence", async () => {
    // project + user
    await db.insert(schema.projects).values({ id: "proj1", name: "WorkHub", identifier: "WH", status: "active", createdAt: new Date(), updatedAt: new Date() });
    await db.insert(schema.users).values({ id: "user1", name: "Eliatan", email: "e@example.com", createdAt: new Date(), updatedAt: new Date() });

    const id = await bugs.createBug({
      title: "Login falha com senha válida",
      description: "O login rejeita credenciais válidas.",
      projectId: "proj1",
      module: "Login",
      severity: "CRITICAL",
      priority: "URGENTE",
      status: "ABERTO",
      assigneeId: "user1",
      stepsToReproduce: "1. Acesse login\n2. Informe senha válida",
      expectedResult: "Login com sucesso",
      actualResult: "Erro inválido",
      dueDate: "2026-12-11",
    });
    expect(id).toBeTruthy();

    // read
    let bug = await bugs.getBug(id);
    expect(bug).toBeTruthy();
    expect(bug!.demand.title).toBe("Login falha com senha válida");
    expect(bug!.demand.projectId).toBe("proj1");
    expect(bug!.demand.assigneeId).toBe("user1");
    expect(bug!.demand.severity).toBe("CRITICAL");
    expect(bug!.demand.priority).toBe("URGENTE");
    expect(bug!.bugStatus).toBe("ABERTO");
    expect(bug!.details?.module).toBe("Login");
    expect(bug!.details?.stepsToReproduce).toContain("1. Acesse login");
    expect(bug!.details?.expectedResult).toBe("Login com sucesso");
    expect(bug!.details?.actualResult).toBe("Erro inválido");
    expect(bug!.assignee?.name).toBe("Eliatan");
    expect(bug!.history.some((h) => h.action === "CREATED")).toBe(true);

    // list + filters + search
    expect((await bugs.listBugs({ projectId: "proj1" })).length).toBe(1);
    expect((await bugs.listBugs({ assigneeId: "user1" })).length).toBe(1);
    expect((await bugs.listBugs({ severity: "CRITICAL" })).length).toBe(1);
    expect((await bugs.listBugs({ priority: "URGENTE" })).length).toBe(1);
    expect((await bugs.listBugs({ status: "ABERTO" })).length).toBe(1);
    expect((await bugs.listBugs({ q: "senha válida" })).length).toBe(1);
    expect((await bugs.listBugs({ status: "FECHADO" })).length).toBe(0);
    expect((await bugs.listBugs({ sort: "priority" })).length).toBe(1);

    // status transitions
    await bugs.setBugStatus(id, "EM_ANALISE");
    expect((await bugs.getBug(id))!.bugStatus).toBe("EM_ANALISE");
    await bugs.setBugStatus(id, "EM_DESENVOLVIMENTO");
    expect((await bugs.getBug(id))!.bugStatus).toBe("EM_DESENVOLVIMENTO");
    await bugs.setBugStatus(id, "CORRIGIDO");
    expect((await bugs.getBug(id))!.bugStatus).toBe("CORRIGIDO");
    await bugs.setBugStatus(id, "AGUARDANDO_RETESTE");
    expect((await bugs.getBug(id))!.bugStatus).toBe("AGUARDANDO_RETESTE");
    await bugs.setBugStatus(id, "REPROVADO");
    expect((await bugs.getBug(id))!.bugStatus).toBe("REPROVADO");
    await bugs.setBugStatus(id, "FECHADO");
    expect((await bugs.getBug(id))!.bugStatus).toBe("FECHADO");

    const history = (await bugs.getBug(id))!.history;
    expect(history.filter((h) => h.action === "STATUS_CHANGED").length).toBeGreaterThan(4);

    // full update
    await bugs.updateBugFull(id, {
      title: "Login falha - atualizado",
      description: "Nova descrição",
      projectId: "proj1",
      module: "Tela de login",
      severity: "HIGH",
      priority: "ALTA",
      status: "ABERTO",
      assigneeId: "user1",
      stepsToReproduce: "Passo",
      expectedResult: "Esperado",
      actualResult: "Obtido",
    });
    bug = await bugs.getBug(id);
    expect(bug!.demand.title).toBe("Login falha - atualizado");
    expect(bug!.demand.severity).toBe("HIGH");
    expect(bug!.demand.priority).toBe("ALTA");
    expect(bug!.bugStatus).toBe("ABERTO");
    expect(bug!.details?.module).toBe("Tela de login");
    expect(bug!.details?.expectedResult).toBe("Esperado");

    // comments
    await bugs.addBugComment(id, "Corrigido na release 1.0", "Eliatan");
    await bugs.addBugComment(id, "Aguardando validação QA", "QA");
    bug = await bugs.getBug(id);
    expect(bug!.comments.length).toBe(2);
    expect(bug!.comments[0].content).toContain("Corrigido");
    expect(bug!.comments[1].authorName).toBe("QA");
    expect(bug!.history.some((h) => h.action === "COMMENT")).toBe(true);

    // QA dashboard honest
    const qa = await bugs.getBugQaDashboard();
    expect(qa.total).toBe(1);
    expect(qa.critical).toBe(0); // severity HIGH now
    expect(qa.open).toBe(1);
    expect(qa.resolutionRate === null || Number.isFinite(qa.resolutionRate)).toBe(true);

    // evolution
    const evolution = await bugs.getBugsEvolution(30);
    expect(evolution.length).toBe(30);
    expect(evolution.reduce((sum, point) => sum + point.created, 0)).toBeGreaterThanOrEqual(1);

    // delete
    const removed = await bugs.deleteBug(id);
    expect(removed).toBe(true);
    expect(await bugs.getBug(id)).toBeNull();
    expect(await bugs.listBugs({ q: "Login falha" })).toHaveLength(0);
    // cascade removes details/comments/history
    expect(await db.select().from(schema.bugComments)).toHaveLength(0);
    expect(await db.select().from(schema.bugDetails)).toHaveLength(0);
    expect(await db.select().from(schema.bugHistory)).toHaveLength(0);
  });

  it("registered + resolved dates persist on create; responsible removed from + Novo bug applies only at form level", async () => {
    await db.insert(schema.projects).values({ id: "proj-dates", name: "Dates", identifier: "DT", status: "active", createdAt: new Date(), updatedAt: new Date() }).catch(() => undefined);
    const id = await bugs.createBug({
      title: "Bug com datas",
      projectId: "proj-dates",
      status: "CORRIGIDO",
      registeredAt: "2026-12-01",
      resolvedAt: "2026-12-05",
      severity: "MEDIUM",
      priority: "MEDIA",
    });
    const bug = await bugs.getBug(id);
    expect(bug).toBeTruthy();
    expect(bug!.demand.createdAt.toISOString().slice(0, 10)).toBe("2026-12-01"); // data de registro
    expect(bug!.demand.resolvedAt).toBeTruthy();
    expect(new Date(bug!.demand.resolvedAt!).toISOString().slice(0, 10)).toBe("2026-12-05"); // data de resolvido
    expect(bug!.demand.completedAt).toBeTruthy();
    // update preserves + changes dates
    await bugs.updateBugFull(id, { title: "Bug com datas", registeredAt: "2026-12-02", resolvedAt: "2026-12-06", status: "FECHADO" });
    const updated = await bugs.getBug(id);
    expect(updated!.demand.createdAt.toISOString().slice(0, 10)).toBe("2026-12-02");
    expect(new Date(updated!.demand.resolvedAt!).toISOString().slice(0, 10)).toBe("2026-12-06");
    await bugs.deleteBug(id);
  });

  it("evidence attachments can be added + listed + removed on a bug", async () => {
    await db.insert(schema.projects).values({ id: "proj2", name: "Evidence", identifier: "EV", status: "active", createdAt: new Date(), updatedAt: new Date() }).catch(() => undefined);
    const id = await bugs.createBug({ title: "Evidence bug", projectId: "proj2", severity: "LOW", priority: "BAIXA", status: "ABERTO" });
    const { uploadAttachment } = await import("@/modules/attachments/service");
    await uploadAttachment({ entityType: "demand", entityId: id, file: new File([new Uint8Array([137, 80, 78, 71])], "screenshot.png", { type: "image/png" }) });
    let bug = await bugs.getBug(id);
    expect(bug!.evidence.length).toBe(1);
    expect(bug!.evidence[0].originalName).toBe("screenshot.png");
    expect(bug!.evidence[0].mimeType).toBe("image/png");
    const { deleteAttachment } = await import("@/modules/attachments/service");
    await deleteAttachment(bug!.evidence[0].id, { entityType: "demand", entityId: id });
    bug = await bugs.getBug(id);
    expect(bug!.evidence.length).toBe(0);
    await bugs.deleteBug(id);
  });
});
