import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let usersService: typeof import("@/modules/users/service");
let projectsService: typeof import("@/modules/projects/service");
let demandsService: typeof import("@/modules/demands/service");
let tasksService: typeof import("@/modules/tasks/service");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

beforeAll(async () => {
  freshTestDb("planning");
  await resetModules();
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  usersService = await import("@/modules/users/service");
  projectsService = await import("@/modules/projects/service");
  demandsService = await import("@/modules/demands/service");
  tasksService = await import("@/modules/tasks/service");
});

afterAll(async () => { (await import("@/lib/db/client")).libsqlClient.close(); });

beforeEach(async () => {
  await db.delete(schema.taskDependencies);
  await db.delete(schema.taskChecklists);
  await db.delete(schema.tasks);
  await db.delete(schema.demandHistory);
  await db.delete(schema.demandChecklists);
  await db.delete(schema.demands);
  await db.delete(schema.projectVersions);
  await db.delete(schema.milestones);
  await db.delete(schema.projects);
  await db.delete(schema.users);
});

async function seed() {
  const now = new Date();
  await db.insert(schema.users).values([
    { id: id(1), name: "Ana", email: "ana@example.com" },
    { id: id(2), name: "Bruno", email: "bruno@example.com" },
  ]);
  await db.insert(schema.projects).values({ id: id(10), name: "Projeto", identifier: "PLAN", createdAt: now, updatedAt: now });
  await db.insert(schema.projectVersions).values({ id: id(11), projectId: id(10), name: "v1" });
  await db.insert(schema.milestones).values([
    { id: id(20), projectId: id(10), name: "Sprint 1", kind: "SPRINT", status: "ATIVA" },
    { id: id(21), projectId: id(10), name: "Release", kind: "MILESTONE", status: "PLANEJADA" },
  ]);
  await db.insert(schema.demands).values([
    { id: id(30), title: "Demanda A", type: "BUG", projectId: id(10), assigneeId: id(1), milestoneId: id(20) },
    { id: id(31), title: "Demanda B", type: "TAREFA", projectId: id(10), assigneeId: id(2), milestoneId: id(21) },
  ]);
  await db.insert(schema.tasks).values([
    { id: id(40), title: "Tarefa A", projectId: id(10), demandId: id(30), milestoneId: id(20), assigneeId: id(1), status: "A_FAZER" },
    { id: id(41), title: "Tarefa B", projectId: id(10), demandId: id(31), assigneeId: id(2), status: "EM_ANDAMENTO" },
  ]);
}

describe("planning integration", () => {
  it("lists users and project option sources", async () => {
    await seed();
    expect(await usersService.listUsers()).toEqual([
      { id: id(1), name: "Ana", email: "ana@example.com" },
      { id: id(2), name: "Bruno", email: "bruno@example.com" },
    ]);
    expect(await projectsService.listProjectVersions(id(10))).toEqual([{ id: id(11), projectId: id(10), name: "v1" }]);
    expect(await projectsService.listMilestones(id(10))).toHaveLength(2);
    expect((await projectsService.listMilestoneDetails(id(10)))[0]).toMatchObject({ projectId: id(10), kind: "SPRINT", status: "ATIVA" });
  });

  it("filters demands and tasks by planning fields with joined labels", async () => {
    await seed();
    const demands = await demandsService.listDemands({ assigneeId: id(1), milestoneId: id(20) });
    expect(demands).toHaveLength(1);
    expect(demands[0].assignee?.name).toBe("Ana");
    expect(demands[0].milestone?.name).toBe("Sprint 1");

    const tasks = await tasksService.listTasks({ demandId: id(31), assigneeId: id(2) });
    expect(tasks).toHaveLength(1);
    expect(tasks[0].task.title).toBe("Tarefa B");
    expect(tasks[0].demand?.title).toBe("Demanda B");
    expect(tasks[0].assignee?.name).toBe("Bruno");

    const sprintTasks = await tasksService.listTasks({ milestoneId: id(20) });
    expect(sprintTasks.map((row) => row.task.id)).toEqual([id(40)]);
  });

  it("creates, updates and deletes milestones with kind and status", async () => {
    await seed();
    const milestoneId = await projectsService.createMilestone({ projectId: id(10), name: "Sprint 2", kind: "SPRINT", status: "PLANEJADA" });
    const before = (await projectsService.listMilestoneDetails(id(10))).find((m) => m.id === milestoneId);
    expect(before).toMatchObject({ kind: "SPRINT", status: "PLANEJADA" });
    await projectsService.updateMilestone(milestoneId, { projectId: id(10), name: "Sprint 2", kind: "SPRINT", status: "ATIVA" });
    expect((await projectsService.listMilestoneDetails(id(10))).find((m) => m.id === milestoneId)?.status).toBe("ATIVA");
    await projectsService.deleteMilestone(milestoneId);
    expect((await projectsService.listMilestones(id(10))).some((m) => m.id === milestoneId)).toBe(false);
  });

  it("creates subtasks and filters by parentTaskId", async () => {
    await seed();
    const subtaskId = await tasksService.createTask({
      title: "Subtarefa",
      parentTaskId: id(40),
      demandId: id(30),
      milestoneId: id(20),
      assigneeId: id(1),
    });
    expect((await tasksService.listTasks({ parentTaskId: id(40) })).map((row) => row.task.id)).toEqual([subtaskId]);
    const detail = await tasksService.getTaskById(id(40));
    expect(detail?.subtasks.map((row) => row.task.id)).toContain(subtaskId);
    await expect(tasksService.updateTask(id(40), { title: "Tarefa A", parentTaskId: subtaskId })).rejects.toThrow(/hierarquia|ciclo/);
  });

  it("creates dependencies, blocks self/cycles and lists joined tasks", async () => {
    await seed();
    const dependencyId = await tasksService.createTaskDependency({ fromTaskId: id(40), toTaskId: id(41), type: "FINISH_TO_START", lagDays: 2 });
    await expect(tasksService.createTaskDependency({ fromTaskId: id(40), toTaskId: id(40), type: "FINISH_TO_START", lagDays: 0 })).rejects.toThrow(/si mesma/);
    await expect(tasksService.createTaskDependency({ fromTaskId: id(41), toTaskId: id(40), type: "FINISH_TO_START", lagDays: 0 })).rejects.toThrow(/ciclo/);
    await expect(tasksService.createTaskDependency({ fromTaskId: id(40), toTaskId: id(41), type: "FINISH_TO_START", lagDays: 0 })).rejects.toThrow(/já existe/);

    const rows = await tasksService.listTaskDependencies({ taskId: id(40) });
    expect(rows).toHaveLength(1);
    expect(rows[0].fromTask?.title).toBe("Tarefa A");
    expect(rows[0].toTask?.title).toBe("Tarefa B");
    await tasksService.deleteTaskDependency(dependencyId);
    expect(await tasksService.listTaskDependencies({ taskId: id(40) })).toHaveLength(0);
  });
});
