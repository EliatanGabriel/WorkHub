import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  projectAdrs,
  projectArchitectures,
  projectDataModels,
  projectDocuments,
  projectFeatures,
  projectModules,
  projectStages,
  projectStrategies,
  projectTechnologies,
  projects,
  type ProjectPlanningPriority,
  type ProjectStatus,
} from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import {
  projectAdrSchema,
  projectArchitectureSchema,
  projectDataModelSchema,
  projectDocumentSchema,
  projectFeatureSchema,
  projectGeneralInfoSchema,
  projectModuleSchema,
  projectStageSchema,
  projectStrategySchema,
  projectTechnologySchema,
  type ProjectAdrFormValues,
  type ProjectArchitectureFormValues,
  type ProjectDataModelFormValues,
  type ProjectDocumentFormValues,
  type ProjectFeatureFormValues,
  type ProjectGeneralInfoFormValues,
  type ProjectModuleFormValues,
  type ProjectStageFormValues,
  type ProjectStrategyFormValues,
  type ProjectTechnologyFormValues,
} from "@/lib/validations/project-planning";
import { getProjectById } from "@/modules/projects/service";

function uid() {
  return crypto.randomUUID();
}

function nullable(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export type ProjectPlanningCounts = {
  technologies: number;
  features: number;
  modules: number;
  stages: number;
  documents: number;
  adrs: number;
};

export type ProjectPlanningOverview = {
  project: {
    id: string;
    name: string;
    description: string | null;
    identifier: string;
    category: string | null;
    status: ProjectStatus;
    problem: string | null;
    mainObjective: string | null;
    targetAudience: string | null;
    projectType: string | null;
    businessModel: string | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  progress: number;
  planningProgress: number;
  counts: ProjectPlanningCounts;
  // Campos gerais também ficam na raiz para consumidores que leem direto do overview.
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: ProjectStatus;
  problem: string | null;
  mainObjective: string | null;
  targetAudience: string | null;
  projectType: string | null;
  businessModel: string | null;
};

export type PlanningProjectListItem = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: ProjectStatus;
  createdAt: Date;
  updatedAt: Date;
  counts: ProjectPlanningCounts;
  planningProgress: number;
  progress: number;
  technologies: number;
  features: number;
  stages: number;
  documents: number;
};

type ProgressInput = {
  general: {
    problem?: string | null;
    mainObjective?: string | null;
    targetAudience?: string | null;
    projectType?: string | null;
    businessModel?: string | null;
  };
  hasStrategy: boolean;
  hasArchitecture: boolean;
  hasDataModel: boolean;
  counts: ProjectPlanningCounts;
};

/**
 * planningProgress é determinístico, em porcentagem inteira (0-100):
 * - Informações gerais: 4 pontos por campo preenchido entre problem, mainObjective,
 *   targetAudience, projectType e businessModel (máx. 20).
 * - Estratégia, arquitetura e modelo de dados: 15 pontos cada quando a linha existe (máx. 45).
 * - Pelo menos um registro de tecnologia, funcionalidade, etapa, documento e ADR:
 *   7 pontos cada (máx. 35). Módulos entram em `counts`, mas não pontuam.
 * Total: 20 + 45 + 35 = 100.
 */
export function calculatePlanningProgress(input: ProgressInput) {
  const generalFields = [
    input.general.problem,
    input.general.mainObjective,
    input.general.targetAudience,
    input.general.projectType,
    input.general.businessModel,
  ];
  const generalPoints = generalFields.filter((value) => !!value?.trim()).length * 4;
  const sectionPoints =
    (input.hasStrategy ? 15 : 0) +
    (input.hasArchitecture ? 15 : 0) +
    (input.hasDataModel ? 15 : 0);
  const collectionPoints = [
    input.counts.technologies,
    input.counts.features,
    input.counts.stages,
    input.counts.documents,
    input.counts.adrs,
  ].filter((count) => count > 0).length * 7;
  return Math.min(100, Math.max(0, Math.round(generalPoints + sectionPoints + collectionPoints)));
}

async function getPlanningCounts(projectId: string): Promise<ProjectPlanningCounts> {
  const [technologyRows, featureRows, moduleRows, stageRows, documentRows, adrRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(projectTechnologies).where(eq(projectTechnologies.projectId, projectId)),
    db.select({ count: sql<number>`count(*)` }).from(projectFeatures).where(eq(projectFeatures.projectId, projectId)),
    db.select({ count: sql<number>`count(*)` }).from(projectModules).where(eq(projectModules.projectId, projectId)),
    db.select({ count: sql<number>`count(*)` }).from(projectStages).where(eq(projectStages.projectId, projectId)),
    db.select({ count: sql<number>`count(*)` }).from(projectDocuments).where(eq(projectDocuments.projectId, projectId)),
    db.select({ count: sql<number>`count(*)` }).from(projectAdrs).where(eq(projectAdrs.projectId, projectId)),
  ]);
  return {
    technologies: Number(technologyRows[0]?.count ?? 0),
    features: Number(featureRows[0]?.count ?? 0),
    modules: Number(moduleRows[0]?.count ?? 0),
    stages: Number(stageRows[0]?.count ?? 0),
    documents: Number(documentRows[0]?.count ?? 0),
    adrs: Number(adrRows[0]?.count ?? 0),
  };
}

export async function updateProjectGeneralInfo(projectId: string, input: ProjectGeneralInfoFormValues) {
  const data = projectGeneralInfoSchema.parse({ ...input, projectId });
  const project = await getProjectById(projectId);
  if (!project) throw new Error("Projeto não encontrado.");
  await db.update(projects).set({
    problem: nullable(data.problem),
    mainObjective: nullable(data.mainObjective),
    targetAudience: nullable(data.targetAudience),
    projectType: nullable(data.projectType),
    businessModel: nullable(data.businessModel),
    updatedAt: new Date(),
  }).where(eq(projects.id, projectId));
}

export async function getProjectStrategy(projectId: string) {
  const [row] = await db.select().from(projectStrategies)
    .where(eq(projectStrategies.projectId, projectId)).limit(1);
  return row ?? null;
}

export async function upsertProjectStrategy(input: ProjectStrategyFormValues) {
  const data = projectStrategySchema.parse(input);
  const values = {
    vision: nullable(data.vision),
    specificObjectives: nullable(data.specificObjectives),
    identifiedProblem: nullable(data.identifiedProblem),
    proposedSolution: nullable(data.proposedSolution),
    targetAudience: nullable(data.targetAudience),
    differentiators: nullable(data.differentiators),
    valueProposition: nullable(data.valueProposition),
    revenueSources: nullable(data.revenueSources),
    requirementsConstraints: nullable(data.requirementsConstraints),
  };
  const existing = await getProjectStrategy(data.projectId);
  const now = new Date();
  if (existing) {
    await db.update(projectStrategies).set({ ...values, updatedAt: now })
      .where(eq(projectStrategies.projectId, data.projectId));
    return existing.id;
  }
  const id = uid();
  await db.insert(projectStrategies).values({
    id,
    projectId: data.projectId,
    ...values,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function deleteProjectStrategy(projectId: string) {
  await db.delete(projectStrategies).where(eq(projectStrategies.projectId, projectId));
}

export async function getProjectArchitecture(projectId: string) {
  const [row] = await db.select().from(projectArchitectures)
    .where(eq(projectArchitectures.projectId, projectId)).limit(1);
  return row ?? null;
}

export async function upsertProjectArchitecture(input: ProjectArchitectureFormValues) {
  const data = projectArchitectureSchema.parse(input);
  const values = {
    architectureType: nullable(data.architectureType),
    systemOrganization: nullable(data.systemOrganization),
    frontend: nullable(data.frontend),
    backend: nullable(data.backend),
    database: nullable(data.database),
    apisIntegrations: nullable(data.apisIntegrations),
    authAuthorization: nullable(data.authAuthorization),
    hostingInfrastructure: nullable(data.hostingInfrastructure),
    environments: nullable(data.environments),
    folderStructure: nullable(data.folderStructure),
    folderStructureNotes: nullable(data.folderStructureNotes),
    flowDescription: nullable(data.flowDescription),
    importantFlows: nullable(data.importantFlows),
    businessRules: nullable(data.businessRules),
  };
  const existing = await getProjectArchitecture(data.projectId);
  const now = new Date();
  if (existing) {
    await db.update(projectArchitectures).set({ ...values, updatedAt: now })
      .where(eq(projectArchitectures.projectId, data.projectId));
    return existing.id;
  }
  const id = uid();
  await db.insert(projectArchitectures).values({
    id,
    projectId: data.projectId,
    ...values,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function deleteProjectArchitecture(projectId: string) {
  await db.delete(projectArchitectures).where(eq(projectArchitectures.projectId, projectId));
}

export async function listProjectTechnologies(projectId: string) {
  const rows = await db.select().from(projectTechnologies)
    .where(eq(projectTechnologies.projectId, projectId))
    .orderBy(projectTechnologies.position, projectTechnologies.createdAt);
  return rows.map((row) => ({ ...row, category: row.category ?? "" }));
}

export async function getTechnologyById(id: string, projectId: string) {
  const [row] = await db.select().from(projectTechnologies)
    .where(and(eq(projectTechnologies.id, id), eq(projectTechnologies.projectId, projectId)))
    .limit(1);
  return row ?? null;
}

export async function createTechnology(input: ProjectTechnologyFormValues) {
  const data = projectTechnologySchema.parse(input);
  const id = uid();
  const now = new Date();
  await db.insert(projectTechnologies).values({
    id,
    projectId: data.projectId,
    name: data.name.trim(),
    category: nullable(data.category),
    purpose: nullable(data.purpose),
    officialUrl: nullable(data.officialUrl),
    notes: nullable(data.notes),
    status: data.status,
    position: data.position ?? 0,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateTechnology(id: string, input: ProjectTechnologyFormValues) {
  const data = projectTechnologySchema.parse(input);
  const existing = await getTechnologyById(id, data.projectId);
  if (!existing) throw new Error("Tecnologia não encontrada neste projeto.");
  await db.update(projectTechnologies).set({
    name: data.name.trim(),
    category: nullable(data.category),
    purpose: nullable(data.purpose),
    officialUrl: nullable(data.officialUrl),
    notes: nullable(data.notes),
    status: data.status,
    position: data.position ?? existing.position,
    updatedAt: new Date(),
  }).where(and(eq(projectTechnologies.id, id), eq(projectTechnologies.projectId, data.projectId)));
}

export async function deleteTechnology(id: string, projectId: string) {
  await db.delete(projectTechnologies)
    .where(and(eq(projectTechnologies.id, id), eq(projectTechnologies.projectId, projectId)));
}

export async function listProjectModules(projectId: string) {
  return db.select().from(projectModules)
    .where(eq(projectModules.projectId, projectId))
    .orderBy(projectModules.position, projectModules.createdAt);
}

export async function getModuleById(id: string, projectId: string) {
  const [row] = await db.select().from(projectModules)
    .where(and(eq(projectModules.id, id), eq(projectModules.projectId, projectId)))
    .limit(1);
  return row ?? null;
}

export async function createModule(input: ProjectModuleFormValues) {
  const data = projectModuleSchema.parse(input);
  const id = uid();
  const now = new Date();
  await db.insert(projectModules).values({
    id,
    projectId: data.projectId,
    name: data.name.trim(),
    description: nullable(data.description),
    position: data.position ?? 0,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateModule(id: string, input: ProjectModuleFormValues) {
  const data = projectModuleSchema.parse(input);
  const existing = await getModuleById(id, data.projectId);
  if (!existing) throw new Error("Módulo não encontrado neste projeto.");
  await db.update(projectModules).set({
    name: data.name.trim(),
    description: nullable(data.description),
    position: data.position ?? existing.position,
    updatedAt: new Date(),
  }).where(and(eq(projectModules.id, id), eq(projectModules.projectId, data.projectId)));
}

export async function deleteModule(id: string, projectId: string) {
  await db.delete(projectModules)
    .where(and(eq(projectModules.id, id), eq(projectModules.projectId, projectId)));
}

export async function listProjectFeatures(projectId: string) {
  return db.select().from(projectFeatures)
    .where(eq(projectFeatures.projectId, projectId))
    .orderBy(projectFeatures.position, projectFeatures.createdAt);
}

export async function getFeatureById(id: string, projectId: string) {
  const [row] = await db.select().from(projectFeatures)
    .where(and(eq(projectFeatures.id, id), eq(projectFeatures.projectId, projectId)))
    .limit(1);
  return row ?? null;
}

async function resolveFeatureModuleId(projectId: string, moduleId?: string | null) {
  const value = nullable(moduleId);
  if (!value) return null;
  const [module] = await db.select({ id: projectModules.id }).from(projectModules)
    .where(and(eq(projectModules.id, value), eq(projectModules.projectId, projectId)))
    .limit(1);
  if (!module) throw new Error("Módulo não encontrado neste projeto.");
  return value;
}

export async function createFeature(input: ProjectFeatureFormValues) {
  const data = projectFeatureSchema.parse(input);
  const moduleId = await resolveFeatureModuleId(data.projectId, data.moduleId);
  const id = uid();
  const now = new Date();
  await db.insert(projectFeatures).values({
    id,
    projectId: data.projectId,
    moduleId,
    name: data.name.trim(),
    description: nullable(data.description),
    objective: nullable(data.objective),
    priority: data.priority,
    status: data.status,
    requirements: nullable(data.requirements),
    technicalNotes: nullable(data.technicalNotes),
    position: data.position ?? 0,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateFeature(id: string, input: ProjectFeatureFormValues) {
  const data = projectFeatureSchema.parse(input);
  const existing = await getFeatureById(id, data.projectId);
  if (!existing) throw new Error("Funcionalidade não encontrada neste projeto.");
  const moduleId = await resolveFeatureModuleId(data.projectId, data.moduleId);
  await db.update(projectFeatures).set({
    moduleId,
    name: data.name.trim(),
    description: nullable(data.description),
    objective: nullable(data.objective),
    priority: data.priority,
    status: data.status,
    requirements: nullable(data.requirements),
    technicalNotes: nullable(data.technicalNotes),
    position: data.position ?? existing.position,
    updatedAt: new Date(),
  }).where(and(eq(projectFeatures.id, id), eq(projectFeatures.projectId, data.projectId)));
}

export async function deleteFeature(id: string, projectId: string) {
  await db.delete(projectFeatures)
    .where(and(eq(projectFeatures.id, id), eq(projectFeatures.projectId, projectId)));
}

export async function getProjectDataModel(projectId: string) {
  const [row] = await db.select().from(projectDataModels)
    .where(eq(projectDataModels.projectId, projectId)).limit(1);
  return row ?? null;
}

export async function upsertProjectDataModel(input: ProjectDataModelFormValues) {
  const data = projectDataModelSchema.parse(input);
  const values = {
    databaseChoice: nullable(data.databaseChoice),
    entities: nullable(data.entities),
    tables: nullable(data.tables),
    fields: nullable(data.fields),
    dataTypes: nullable(data.dataTypes),
    relationships: nullable(data.relationships),
    integrityRules: nullable(data.integrityRules),
    notes: nullable(data.notes),
    diagram: nullable(data.diagram),
  };
  const existing = await getProjectDataModel(data.projectId);
  const now = new Date();
  if (existing) {
    await db.update(projectDataModels).set({ ...values, updatedAt: now })
      .where(eq(projectDataModels.projectId, data.projectId));
    return existing.id;
  }
  const id = uid();
  await db.insert(projectDataModels).values({
    id,
    projectId: data.projectId,
    ...values,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function deleteProjectDataModel(projectId: string) {
  await db.delete(projectDataModels).where(eq(projectDataModels.projectId, projectId));
}

export async function listProjectStages(projectId: string) {
  return db.select().from(projectStages)
    .where(eq(projectStages.projectId, projectId))
    .orderBy(projectStages.position, projectStages.createdAt);
}

export async function getStageById(id: string, projectId: string) {
  const [row] = await db.select().from(projectStages)
    .where(and(eq(projectStages.id, id), eq(projectStages.projectId, projectId)))
    .limit(1);
  return row ?? null;
}

export async function createStage(input: ProjectStageFormValues) {
  const data = projectStageSchema.parse(input);
  const id = uid();
  const now = new Date();
  await db.insert(projectStages).values({
    id,
    projectId: data.projectId,
    name: data.name.trim(),
    description: nullable(data.description),
    startDate: parseDateInput(data.startDate),
    endDate: parseDateInput(data.endDate),
    status: data.status,
    priority: data.priority,
    notes: nullable(data.notes),
    position: data.position ?? 0,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateStage(id: string, input: ProjectStageFormValues) {
  const data = projectStageSchema.parse(input);
  const existing = await getStageById(id, data.projectId);
  if (!existing) throw new Error("Etapa não encontrada neste projeto.");
  await db.update(projectStages).set({
    name: data.name.trim(),
    description: nullable(data.description),
    startDate: parseDateInput(data.startDate),
    endDate: parseDateInput(data.endDate),
    status: data.status,
    priority: data.priority,
    notes: nullable(data.notes),
    position: data.position ?? existing.position,
    updatedAt: new Date(),
  }).where(and(eq(projectStages.id, id), eq(projectStages.projectId, data.projectId)));
}

export async function deleteStage(id: string, projectId: string) {
  await db.delete(projectStages)
    .where(and(eq(projectStages.id, id), eq(projectStages.projectId, projectId)));
}

type SuggestedStage = {
  name: string;
  description: string;
  priority: ProjectPlanningPriority;
  durationDays: number;
  notes: string;
};

/** Modelo inicial de cronograma: 10 etapas reais, editáveis e persistidas sob demanda. */
export const suggestedProjectStages: readonly SuggestedStage[] = [
  {
    name: "Levantamento e alinhamento de requisitos",
    description: "Elicitar necessidades com stakeholders e registrar o escopo inicial.",
    priority: "CRITICA",
    durationDays: 7,
    notes: "Validar com os envolvidos antes de avançar.",
  },
  {
    name: "Pesquisa e análise de viabilidade",
    description: "Avaliar alternativas técnicas, custos, riscos e restrições.",
    priority: "ALTA",
    durationDays: 7,
    notes: "Registrar evidências e decisões preliminares.",
  },
  {
    name: "Definição de escopo e prioridades",
    description: "Consolidar funcionalidades, priorizar entregas e definir MVP.",
    priority: "CRITICA",
    durationDays: 5,
    notes: "Manter as funcionalidades críticas na primeira entrega.",
  },
  {
    name: "Arquitetura e decisões técnicas",
    description: "Definir arquitetura, integrações e registrar ADRs das escolhas principais.",
    priority: "ALTA",
    durationDays: 7,
    notes: "Revisar decisões com o time técnico.",
  },
  {
    name: "Modelagem de dados e integrações",
    description: "Modelar entidades, relacionamentos e contratos de APIs.",
    priority: "ALTA",
    durationDays: 7,
    notes: "Validar integridade e regras de negócio.",
  },
  {
    name: "Prototipação e design de interfaces",
    description: "Criar fluxos, telas e protótipos para validação com usuários.",
    priority: "MEDIA",
    durationDays: 7,
    notes: "Validar usabilidade antes do desenvolvimento.",
  },
  {
    name: "Configuração de ambientes e infraestrutura",
    description: "Preparar repositórios, ambientes, CI/CD e observabilidade.",
    priority: "ALTA",
    durationDays: 5,
    notes: "Documentar variáveis de ambiente e acessos.",
  },
  {
    name: "Desenvolvimento iterativo das funcionalidades",
    description: "Implementar as funcionalidades priorizadas em ciclos curtos.",
    priority: "CRITICA",
    durationDays: 21,
    notes: "Revisar progresso periodicamente e ajustar prioridades.",
  },
  {
    name: "Testes, validação e ajustes",
    description: "Executar testes funcionais, técnicos e de aceite; corrigir desvios.",
    priority: "ALTA",
    durationDays: 10,
    notes: "Registrar bugs e vincular links com o módulo de Bugs.",
  },
  {
    name: "Entrega, documentação e acompanhamento",
    description: "Publicar a versão, finalizar documentação e acompanhar indicadores pós-entrega.",
    priority: "MEDIA",
    durationDays: 7,
    notes: "Atualizar documentação e registrar aprendizados.",
  },
];

export async function seedSuggestedStages(projectId: string) {
  const project = await getProjectById(projectId);
  if (!project) throw new Error("Projeto não encontrado.");

  const existing = await listProjectStages(projectId);
  const existingNames = new Set(existing.map((stage) => stage.name.trim().toLocaleLowerCase("pt-BR")));
  const toCreate = suggestedProjectStages.filter(
    (stage) => !existingNames.has(stage.name.toLocaleLowerCase("pt-BR")),
  );

  if (toCreate.length === 0) return { created: 0, skipped: suggestedProjectStages.length };

  const baseDate = project.startDate ? new Date(project.startDate) : new Date();
  baseDate.setHours(0, 0, 0, 0);
  let cursor = new Date(baseDate);
  let position = existing.reduce((max, stage) => Math.max(max, stage.position), -1) + 1;
  const now = new Date();

  const rows = toCreate.map((stage) => {
    const startDate = new Date(cursor);
    const endDate = new Date(cursor);
    endDate.setDate(endDate.getDate() + stage.durationDays - 1);
    cursor = new Date(endDate);
    cursor.setDate(cursor.getDate() + 1);

    return {
      id: uid(),
      projectId,
      name: stage.name,
      description: stage.description,
      startDate,
      endDate,
      status: "PLANEJADA" as const,
      priority: stage.priority,
      notes: stage.notes,
      position: position++,
      createdAt: now,
      updatedAt: now,
    };
  });

  await db.insert(projectStages).values(rows);
  return { created: rows.length, skipped: suggestedProjectStages.length - rows.length };
}

export async function listProjectDocuments(projectId: string) {
  const rows = await db.select().from(projectDocuments)
    .where(eq(projectDocuments.projectId, projectId))
    .orderBy(desc(projectDocuments.updatedAt));
  return rows.map((row) => ({ ...row, category: row.category ?? "" }));
}

export async function getDocumentById(id: string, projectId: string) {
  const [row] = await db.select().from(projectDocuments)
    .where(and(eq(projectDocuments.id, id), eq(projectDocuments.projectId, projectId)))
    .limit(1);
  return row ?? null;
}

export async function createDocument(input: ProjectDocumentFormValues) {
  const data = projectDocumentSchema.parse(input);
  const id = uid();
  const now = new Date();
  await db.insert(projectDocuments).values({
    id,
    projectId: data.projectId,
    title: data.title.trim(),
    category: nullable(data.category),
    content: nullable(data.content),
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateDocument(id: string, input: ProjectDocumentFormValues) {
  const data = projectDocumentSchema.parse(input);
  const existing = await getDocumentById(id, data.projectId);
  if (!existing) throw new Error("Documento não encontrado neste projeto.");
  await db.update(projectDocuments).set({
    title: data.title.trim(),
    category: nullable(data.category),
    content: nullable(data.content),
    updatedAt: new Date(),
  }).where(and(eq(projectDocuments.id, id), eq(projectDocuments.projectId, data.projectId)));
}

export async function deleteDocument(id: string, projectId: string) {
  await db.delete(projectDocuments)
    .where(and(eq(projectDocuments.id, id), eq(projectDocuments.projectId, projectId)));
}

export async function listProjectAdrs(projectId: string) {
  return db.select().from(projectAdrs)
    .where(eq(projectAdrs.projectId, projectId))
    .orderBy(desc(projectAdrs.updatedAt));
}

export async function getAdrById(id: string, projectId: string) {
  const [row] = await db.select().from(projectAdrs)
    .where(and(eq(projectAdrs.id, id), eq(projectAdrs.projectId, projectId)))
    .limit(1);
  return row ?? null;
}

export async function createAdr(input: ProjectAdrFormValues) {
  const data = projectAdrSchema.parse(input);
  const id = uid();
  const now = new Date();
  await db.insert(projectAdrs).values({
    id,
    projectId: data.projectId,
    title: data.title.trim(),
    context: nullable(data.context),
    decision: nullable(data.decision),
    alternatives: nullable(data.alternatives),
    rationale: nullable(data.rationale),
    consequences: nullable(data.consequences),
    decisionDate: parseDateInput(data.decisionDate),
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateAdr(id: string, input: ProjectAdrFormValues) {
  const data = projectAdrSchema.parse(input);
  const existing = await getAdrById(id, data.projectId);
  if (!existing) throw new Error("ADR não encontrado neste projeto.");
  await db.update(projectAdrs).set({
    title: data.title.trim(),
    context: nullable(data.context),
    decision: nullable(data.decision),
    alternatives: nullable(data.alternatives),
    rationale: nullable(data.rationale),
    consequences: nullable(data.consequences),
    decisionDate: parseDateInput(data.decisionDate),
    updatedAt: new Date(),
  }).where(and(eq(projectAdrs.id, id), eq(projectAdrs.projectId, data.projectId)));
}

export async function deleteAdr(id: string, projectId: string) {
  await db.delete(projectAdrs)
    .where(and(eq(projectAdrs.id, id), eq(projectAdrs.projectId, projectId)));
}

export async function getProjectPlanningOverview(projectId: string): Promise<ProjectPlanningOverview | null> {
  const project = await getProjectById(projectId);
  if (!project) return null;
  const [strategy, architecture, dataModel, counts] = await Promise.all([
    getProjectStrategy(projectId),
    getProjectArchitecture(projectId),
    getProjectDataModel(projectId),
    getPlanningCounts(projectId),
  ]);
  const progress = calculatePlanningProgress({
    general: project,
    hasStrategy: !!strategy,
    hasArchitecture: !!architecture,
    hasDataModel: !!dataModel,
    counts,
  });
  return {
    project,
    progress,
    planningProgress: progress,
    counts,
    id: project.id,
    name: project.name,
    description: project.description,
    category: project.category,
    status: project.status,
    problem: project.problem,
    mainObjective: project.mainObjective,
    targetAudience: project.targetAudience,
    projectType: project.projectType,
    businessModel: project.businessModel,
  };
}

export async function getProjectPlanningBundle(projectId: string) {
  const overview = await getProjectPlanningOverview(projectId);
  if (!overview) return null;
  const [strategy, architecture, dataModel, technologies, modules, features, stages, documents, adrs] = await Promise.all([
    getProjectStrategy(projectId),
    getProjectArchitecture(projectId),
    getProjectDataModel(projectId),
    listProjectTechnologies(projectId),
    listProjectModules(projectId),
    listProjectFeatures(projectId),
    listProjectStages(projectId),
    listProjectDocuments(projectId),
    listProjectAdrs(projectId),
  ]);
  return { overview, strategy, architecture, dataModel, technologies, modules, features, stages, documents, adrs };
}

type CountRow = { projectId: string; count: number | string | null };

function toCountMap(rows: CountRow[]) {
  return new Map(rows.map((row) => [row.projectId, Number(row.count ?? 0)]));
}

export async function getPlanningProjects(): Promise<PlanningProjectListItem[]> {
  const rows = await db.select({
    id: projects.id,
    name: projects.name,
    description: projects.description,
    category: projects.category,
    status: projects.status,
    problem: projects.problem,
    mainObjective: projects.mainObjective,
    targetAudience: projects.targetAudience,
    projectType: projects.projectType,
    businessModel: projects.businessModel,
    createdAt: projects.createdAt,
    updatedAt: projects.updatedAt,
  }).from(projects).orderBy(desc(projects.updatedAt));
  if (rows.length === 0) return [];

  const [technologyCounts, featureCounts, moduleCounts, stageCounts, documentCounts, adrCounts, strategies, architectures, dataModels] = await Promise.all([
    db.select({ projectId: projectTechnologies.projectId, count: sql<number>`count(*)` }).from(projectTechnologies).groupBy(projectTechnologies.projectId),
    db.select({ projectId: projectFeatures.projectId, count: sql<number>`count(*)` }).from(projectFeatures).groupBy(projectFeatures.projectId),
    db.select({ projectId: projectModules.projectId, count: sql<number>`count(*)` }).from(projectModules).groupBy(projectModules.projectId),
    db.select({ projectId: projectStages.projectId, count: sql<number>`count(*)` }).from(projectStages).groupBy(projectStages.projectId),
    db.select({ projectId: projectDocuments.projectId, count: sql<number>`count(*)` }).from(projectDocuments).groupBy(projectDocuments.projectId),
    db.select({ projectId: projectAdrs.projectId, count: sql<number>`count(*)` }).from(projectAdrs).groupBy(projectAdrs.projectId),
    db.select({ projectId: projectStrategies.projectId }).from(projectStrategies),
    db.select({ projectId: projectArchitectures.projectId }).from(projectArchitectures),
    db.select({ projectId: projectDataModels.projectId }).from(projectDataModels),
  ]);

  const technologyMap = toCountMap(technologyCounts);
  const featureMap = toCountMap(featureCounts);
  const moduleMap = toCountMap(moduleCounts);
  const stageMap = toCountMap(stageCounts);
  const documentMap = toCountMap(documentCounts);
  const adrMap = toCountMap(adrCounts);
  const strategyIds = new Set(strategies.map((row) => row.projectId));
  const architectureIds = new Set(architectures.map((row) => row.projectId));
  const dataModelIds = new Set(dataModels.map((row) => row.projectId));

  return rows.map((row) => {
    const counts: ProjectPlanningCounts = {
      technologies: technologyMap.get(row.id) ?? 0,
      features: featureMap.get(row.id) ?? 0,
      modules: moduleMap.get(row.id) ?? 0,
      stages: stageMap.get(row.id) ?? 0,
      documents: documentMap.get(row.id) ?? 0,
      adrs: adrMap.get(row.id) ?? 0,
    };
    const { problem, mainObjective, targetAudience, projectType, businessModel, ...base } = row;
    const progress = calculatePlanningProgress({
      general: { problem, mainObjective, targetAudience, projectType, businessModel },
      hasStrategy: strategyIds.has(row.id),
      hasArchitecture: architectureIds.has(row.id),
      hasDataModel: dataModelIds.has(row.id),
      counts,
    });
    return {
      ...base,
      counts,
      planningProgress: progress,
      progress,
      technologies: counts.technologies,
      features: counts.features,
      stages: counts.stages,
      documents: counts.documents,
    };
  });
}

/* ============================ Conversões (Etapa 4) ============================ */

export function featureOriginMarker(featureId: string): string {
  return `Origem planejamento: feature ${featureId}`;
}

async function loadFeatureForConversion(featureId: string) {
  const [feature] = await db.select().from(projectFeatures).where(eq(projectFeatures.id, featureId)).limit(1);
  if (!feature) throw new Error("Funcionalidade não encontrada no planejamento");
  return feature;
}

/** Converte a funcionalidade planejada em tarefa do projeto (idempotente pela origem). */
export async function convertFeatureToTask(featureId: string) {
  const marker = featureOriginMarker(featureId);
  const { tasks: tasksTable } = await import("@/lib/db/schema/organization");
  const { like } = await import("drizzle-orm");
  const [existing] = await db.select({ id: tasksTable.id }).from(tasksTable).where(like(tasksTable.notes, `%${marker}%`)).limit(1);
  if (existing) return { taskId: existing.id, duplicate: true };
  const feature = await loadFeatureForConversion(featureId);
  const { createTask } = await import("@/modules/tasks/service");
  const description = [feature.description, feature.objective].filter(Boolean).join("\n\n");
  const taskId = await createTask({
    title: feature.name,
    description,
    projectId: feature.projectId,
    priority: feature.priority,
    status: "A_FAZER",
    type: "PROFISSIONAL",
    notes: marker,
  } as Parameters<typeof createTask>[0]);
  return { taskId, duplicate: false };
}

/** Converte a funcionalidade planejada em demanda IMPLEMENTACAO (idempotente pela origem). */
export async function convertFeatureToDemand(featureId: string) {
  const marker = featureOriginMarker(featureId);
  const { createDemand, findDemandByTechnicalMarker } = await import("@/modules/demands/service");
  const existing = await findDemandByTechnicalMarker(marker);
  if (existing) return { demandId: existing.id, duplicate: true };
  const feature = await loadFeatureForConversion(featureId);
  const description = [feature.description, feature.objective, feature.requirements].filter(Boolean).join("\n\n");
  const demandId = await createDemand({
    title: feature.name,
    description,
    type: "IMPLEMENTACAO",
    priority: feature.priority as "MEDIA",
    status: "BACKLOG",
    projectId: feature.projectId,
    assigneeId: "",
    milestoneId: "",
    dueDate: "",
    acceptanceCriteria: feature.requirements ?? "",
    technicalNotes: marker,
  });
  return { demandId, duplicate: false };
}

/** Todas as etapas de todos os projetos (fonte do Gantt para a visão de planejamento). */
export async function listAllProjectStages() {
  return db
    .select({ stage: projectStages, project: { id: projects.id, name: projects.name } })
    .from(projectStages)
    .leftJoin(projects, eq(projectStages.projectId, projects.id))
    .orderBy(projectStages.projectId, projectStages.position, projectStages.createdAt);
}
