export type GanttItemType = "MILESTONE" | "DEMAND" | "TASK";

export type GanttView = "day" | "week" | "month";

export type GanttItem = {
  id: string;
  type: GanttItemType;
  title: string;
  description: string | null;
  projectId: string | null;
  projectName: string | null;
  start: string | null;
  end: string | null;
  status: string;
  priority: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  progress: number | null;
  href: string;
  createdAt: string;
  milestoneName: string | null;
  demandTitle: string | null;
  milestoneKind: string | null;
};

export type GanttProject = {
  id: string;
  name: string;
  identifier: string;
  status: string;
  progress: number;
  start: string | null;
  end: string | null;
};

export type GanttDependency = {
  id: string;
  fromTaskId: string;
  toTaskId: string;
  fromTitle: string;
  toTitle: string;
  fromStatus: string | null;
  toStatus: string | null;
  type: string;
  lagDays: number;
};

export type GanttUser = {
  id: string;
  name: string;
};
