export type WorkflowEntityType = "DEMAND" | "TASK";

export type WorkflowStageItem = {
  id: string;
  projectId: string | null;
  projectName: string | null;
  entityType: WorkflowEntityType;
  name: string;
  color: string;
  position: number;
  isFinal: boolean;
  createdAt: string;
};

export type WorkflowProjectOption = { id: string; name: string };

export type WorkflowStats = {
  total: number;
  global: number;
  project: number;
  flows: number;
  demands: number;
  tasks: number;
};
