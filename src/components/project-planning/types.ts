export type PlanningStatus =
  | "not_started"
  | "active"
  | "paused"
  | "completed"
  | "archived";

export type PlanningPriority = "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";

export type TechnologyStatus = "PLANNED" | "CONFIGURED" | "DISCARDED";

export type FeatureStatus =
  | "NAO_INICIADA"
  | "PLANEJADA"
  | "EM_DESENVOLVIMENTO"
  | "CONCLUIDA"
  | "CANCELADA";

export type StageStatus = "PLANEJADA" | "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA";

export type PlanningProjectItem = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: PlanningStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  progress: number;
  technologies: number;
  features: number;
  stages: number;
  documents: number;
};

export type PlanningOverview = {
  project: {
    id: string;
    name: string;
    description: string | null;
    identifier: string;
    category: string | null;
    status: PlanningStatus;
    problem: string | null;
    mainObjective: string | null;
    targetAudience: string | null;
    projectType: string | null;
    businessModel: string | null;
    notes: string | null;
    createdAt: Date | string;
    updatedAt: Date | string;
  };
  progress: number;
  counts: {
    technologies: number;
    modules: number;
    features: number;
    stages: number;
    documents: number;
    adrs: number;
  };
};

export type StrategyRecord = {
  id: string;
  projectId: string;
  vision: string | null;
  specificObjectives: string | null;
  identifiedProblem: string | null;
  proposedSolution: string | null;
  targetAudience: string | null;
  differentiators: string | null;
  valueProposition: string | null;
  revenueSources: string | null;
  requirementsConstraints: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type ArchitectureRecord = {
  id: string;
  projectId: string;
  architectureType: string | null;
  systemOrganization: string | null;
  frontend: string | null;
  backend: string | null;
  database: string | null;
  apisIntegrations: string | null;
  authAuthorization: string | null;
  hostingInfrastructure: string | null;
  environments: string | null;
  folderStructure: string | null;
  folderStructureNotes: string | null;
  flowDescription: string | null;
  importantFlows: string | null;
  businessRules: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type DataModelRecord = {
  id: string;
  projectId: string;
  databaseChoice: string | null;
  entities: string | null;
  tables: string | null;
  fields: string | null;
  dataTypes: string | null;
  relationships: string | null;
  integrityRules: string | null;
  notes: string | null;
  diagram: string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type TechnologyRecord = {
  id: string;
  projectId: string;
  name: string;
  category: string;
  purpose: string | null;
  officialUrl: string | null;
  notes: string | null;
  status: TechnologyStatus;
  position: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type ModuleRecord = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  position: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type FeatureRecord = {
  id: string;
  projectId: string;
  moduleId: string | null;
  name: string;
  description: string | null;
  objective: string | null;
  priority: PlanningPriority;
  status: FeatureStatus;
  requirements: string | null;
  technicalNotes: string | null;
  position: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type StageRecord = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  startDate: Date | string | null;
  endDate: Date | string | null;
  status: StageStatus;
  priority: PlanningPriority;
  notes: string | null;
  position: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type DocumentRecord = {
  id: string;
  projectId: string;
  title: string;
  category: string;
  content: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

export type AdrRecord = {
  id: string;
  projectId: string;
  title: string;
  context: string | null;
  decision: string | null;
  alternatives: string | null;
  rationale: string | null;
  consequences: string | null;
  decisionDate: Date | string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type ProjectPlanningBundle = {
  overview: PlanningOverview;
  strategy: StrategyRecord | null;
  architecture: ArchitectureRecord | null;
  dataModel: DataModelRecord | null;
  technologies: TechnologyRecord[];
  modules: ModuleRecord[];
  features: FeatureRecord[];
  stages: StageRecord[];
  documents: DocumentRecord[];
  adrs: AdrRecord[];
};
