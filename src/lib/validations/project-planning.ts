import { z } from "zod";

export const projectPlanningStatusValues = ["PLANEJADA", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"] as const;
export const projectPlanningPriorityValues = ["BAIXA", "MEDIA", "ALTA", "CRITICA"] as const;
export const projectTechnologyStatusValues = ["PLANNED", "CONFIGURED", "DISCARDED"] as const;
export const projectFeatureStatusValues = ["NAO_INICIADA", "PLANEJADA", "EM_DESENVOLVIMENTO", "CONCLUIDA", "CANCELADA"] as const;

export const projectPlanningStatusSchema = z.enum(projectPlanningStatusValues);
export const projectPlanningPrioritySchema = z.enum(projectPlanningPriorityValues);
export const projectTechnologyStatusSchema = z.enum(projectTechnologyStatusValues);
export const projectFeatureStatusSchema = z.enum(projectFeatureStatusValues);

/** Datas de formulário (input type="date"); serviços convertem com parseDateInput. */
export const projectPlanningDateSchema = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional().or(z.literal(""));

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const projectIdSchema = z.string().uuid("Projeto obrigatório");
const positionSchema = z.coerce.number().int().min(0).max(100000).optional();

export const projectGeneralInfoSchema = z.object({
  projectId: projectIdSchema,
  problem: optionalText(5000),
  mainObjective: optionalText(5000),
  targetAudience: optionalText(2000),
  projectType: optionalText(120),
  businessModel: optionalText(120),
});

export const projectStrategySchema = z.object({
  projectId: projectIdSchema,
  vision: optionalText(8000),
  specificObjectives: optionalText(8000),
  identifiedProblem: optionalText(8000),
  proposedSolution: optionalText(8000),
  targetAudience: optionalText(5000),
  differentiators: optionalText(8000),
  valueProposition: optionalText(8000),
  revenueSources: optionalText(8000),
  requirementsConstraints: optionalText(8000),
});

export const projectArchitectureSchema = z.object({
  projectId: projectIdSchema,
  architectureType: optionalText(2000),
  systemOrganization: optionalText(8000),
  frontend: optionalText(5000),
  backend: optionalText(5000),
  database: optionalText(5000),
  apisIntegrations: optionalText(8000),
  authAuthorization: optionalText(8000),
  hostingInfrastructure: optionalText(8000),
  environments: optionalText(8000),
  folderStructure: optionalText(12000),
  folderStructureNotes: optionalText(5000),
  flowDescription: optionalText(8000),
  importantFlows: optionalText(8000),
  businessRules: optionalText(8000),
});

export const projectTechnologySchema = z.object({
  projectId: projectIdSchema,
  name: z.string().trim().min(1, "Nome obrigatório").max(160),
  category: optionalText(80),
  purpose: optionalText(2000),
  officialUrl: z.string().trim().url("URL inválida").optional().or(z.literal("")),
  notes: optionalText(4000),
  status: projectTechnologyStatusSchema.default("PLANNED"),
  position: positionSchema,
});

export const projectModuleSchema = z.object({
  projectId: projectIdSchema,
  name: z.string().trim().min(2, "Nome obrigatório").max(160),
  description: optionalText(4000),
  position: positionSchema,
});

export const projectFeatureSchema = z.object({
  projectId: projectIdSchema,
  moduleId: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(2, "Nome obrigatório").max(160),
  description: optionalText(4000),
  objective: optionalText(8000),
  priority: projectPlanningPrioritySchema.default("MEDIA"),
  status: projectFeatureStatusSchema.default("NAO_INICIADA"),
  requirements: optionalText(8000),
  technicalNotes: optionalText(8000),
  position: positionSchema,
});

export const projectDataModelSchema = z.object({
  projectId: projectIdSchema,
  databaseChoice: optionalText(2000),
  entities: optionalText(8000),
  tables: optionalText(8000),
  fields: optionalText(8000),
  dataTypes: optionalText(8000),
  relationships: optionalText(8000),
  integrityRules: optionalText(8000),
  notes: optionalText(8000),
  diagram: optionalText(20000),
});

export const projectStageSchema = z.object({
  projectId: projectIdSchema,
  name: z.string().trim().min(2, "Nome obrigatório").max(160),
  description: optionalText(4000),
  startDate: projectPlanningDateSchema,
  endDate: projectPlanningDateSchema,
  status: projectPlanningStatusSchema.default("PLANEJADA"),
  priority: projectPlanningPrioritySchema.default("MEDIA"),
  notes: optionalText(4000),
  position: positionSchema,
});

export const projectDocumentSchema = z.object({
  projectId: projectIdSchema,
  title: z.string().trim().min(2, "Título obrigatório").max(200),
  category: optionalText(80),
  content: optionalText(50000),
});

export const projectAdrSchema = z.object({
  projectId: projectIdSchema,
  title: z.string().trim().min(2, "Título obrigatório").max(200),
  context: optionalText(10000),
  decision: optionalText(10000),
  alternatives: optionalText(10000),
  rationale: optionalText(10000),
  consequences: optionalText(10000),
  decisionDate: projectPlanningDateSchema,
});

export type ProjectGeneralInfoFormValues = z.infer<typeof projectGeneralInfoSchema>;
export type ProjectStrategyFormValues = z.infer<typeof projectStrategySchema>;
export type ProjectArchitectureFormValues = z.infer<typeof projectArchitectureSchema>;
export type ProjectTechnologyFormValues = z.infer<typeof projectTechnologySchema>;
export type ProjectModuleFormValues = z.infer<typeof projectModuleSchema>;
export type ProjectFeatureFormValues = z.infer<typeof projectFeatureSchema>;
export type ProjectDataModelFormValues = z.infer<typeof projectDataModelSchema>;
export type ProjectStageFormValues = z.infer<typeof projectStageSchema>;
export type ProjectDocumentFormValues = z.infer<typeof projectDocumentSchema>;
export type ProjectAdrFormValues = z.infer<typeof projectAdrSchema>;
