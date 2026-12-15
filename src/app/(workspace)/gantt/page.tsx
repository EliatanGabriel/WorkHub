import { GanttClient } from "@/components/gantt/gantt-client";
import type { GanttDependency, GanttItem, GanttProject, GanttUser } from "@/components/gantt/types";
import { toDateKey } from "@/lib/dates";
import { listDemands, listDemandChecklistProgress } from "@/modules/demands/service";
import { listMilestoneDetails, listProjects } from "@/modules/projects/service";
import {
  listTaskChecklistProgress,
  listTaskDependencies,
  listTasks,
} from "@/modules/tasks/service";
import { listUsers } from "@/lib/users";
import { listAllProjectStages } from "@/modules/project-planning/service";
import { demandHref } from "@/lib/demands";

function checklistProgress(total: number, done: number): number | null {
  if (!total) return null;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

export default async function GanttPage() {
  const [projectRows, milestoneRows, taskRows, demandRows, dependencyRows, userRows, taskProgressRows, demandProgressRows, stageRows] =
    await Promise.all([
      listProjects(),
      listMilestoneDetails(),
      listTasks(),
      listDemands(),
      listTaskDependencies(),
      listUsers(),
      listTaskChecklistProgress(),
      listDemandChecklistProgress(),
      listAllProjectStages().catch(() => []),
    ]);

  const projectById = new Map(projectRows.map((project) => [project.id, project]));
  const taskProgress = new Map(taskProgressRows.map((row) => [row.taskId, checklistProgress(row.total, row.done)]));
  const demandProgress = new Map(
    demandProgressRows.map((row) => [row.demandId, checklistProgress(row.total, row.done)]),
  );

  const projects: GanttProject[] = projectRows.map((project) => ({
    id: project.id,
    name: project.name,
    identifier: project.identifier,
    status: project.status,
    start: toDateKey(project.startDate) || null,
    end: toDateKey(project.endDate) || null,
  }));

  const milestones: GanttItem[] = milestoneRows.map((milestone) => ({
    id: milestone.id,
    type: "MILESTONE",
    title: milestone.name,
    description: milestone.goal,
    projectId: milestone.projectId,
    projectName: milestone.projectId ? projectById.get(milestone.projectId)?.name ?? null : null,
    start: toDateKey(milestone.startDate) || null,
    end: toDateKey(milestone.endDate) || null,
    status: milestone.status,
    priority: null,
    assigneeId: null,
    assigneeName: null,
    progress: null,
    href: `/projects/${milestone.projectId}`,
    createdAt: toDateKey(milestone.createdAt),
    milestoneName: null,
    demandTitle: null,
    milestoneKind: milestone.kind,
  }));

  const demands: GanttItem[] = demandRows.map(({ demand, project, assignee, milestone }) => ({
    id: demand.id,
    type: "DEMAND",
    title: demand.title,
    description: demand.description,
    projectId: demand.projectId,
    projectName: project?.name ?? null,
    start: toDateKey(demand.dueDate) || null,
    end: toDateKey(demand.dueDate) || null,
    status: demand.status,
    priority: demand.priority,
    assigneeId: demand.assigneeId,
    assigneeName: assignee?.name ?? null,
    progress: demandProgress.get(demand.id) ?? null,
    href: demandHref(demand),
    createdAt: toDateKey(demand.createdAt),
    milestoneName: milestone?.name ?? null,
    demandTitle: null,
    milestoneKind: milestone?.kind ?? null,
  }));

  const tasks: GanttItem[] = taskRows.map(({ task, project, assignee, milestone, demand }) => ({
    id: task.id,
    type: "TASK",
    title: task.title,
    description: task.description ?? task.notes,
    projectId: task.projectId,
    projectName: project?.name ?? null,
    start: toDateKey(task.startDate) || null,
    end: toDateKey(task.dueDate) || null,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId,
    assigneeName: assignee?.name ?? null,
    progress: taskProgress.get(task.id) ?? null,
    href: `/tasks/${task.id}`,
    createdAt: toDateKey(task.createdAt),
    milestoneName: milestone?.name ?? null,
    demandTitle: demand?.title ?? null,
    milestoneKind: milestone?.kind ?? null,
  }));

  const stages: GanttItem[] = stageRows.map(({ stage, project }) => ({
    id: stage.id,
    type: "STAGE",
    title: stage.name,
    description: stage.description,
    projectId: stage.projectId,
    projectName: project?.name ?? null,
    start: toDateKey(stage.startDate) || null,
    end: toDateKey(stage.endDate) || null,
    status: stage.status,
    priority: stage.priority,
    assigneeId: null,
    assigneeName: null,
    progress: null,
    href: `/projects/planning/${stage.projectId}?tab=schedule`,
    createdAt: toDateKey(stage.createdAt),
    milestoneName: null,
    demandTitle: null,
    milestoneKind: null,
  }));

  const dependencies: GanttDependency[] = dependencyRows.map(({ dependency, fromTask, toTask }) => ({
    id: dependency.id,
    fromTaskId: dependency.fromTaskId,
    toTaskId: dependency.toTaskId,
    fromTitle: fromTask?.title ?? "Tarefa removida",
    toTitle: toTask?.title ?? "Tarefa removida",
    fromStatus: fromTask?.status ?? null,
    toStatus: toTask?.status ?? null,
    type: dependency.type,
    lagDays: dependency.lagDays ?? 0,
  }));

  const users: GanttUser[] = userRows.map((user) => ({ id: user.id, name: user.name }));

  return (
    <GanttClient
      items={[...milestones, ...demands, ...tasks, ...stages]}
      projects={projects}
      users={users}
      dependencies={dependencies}
      todayKey={toDateKey(new Date())}
    />
  );
}
