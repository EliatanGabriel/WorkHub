import { z } from "zod";

export const qaPlanStatusSchema = z.enum(["RASCUNHO", "ATIVO", "CONCLUIDO", "ARQUIVADO"]);
export const qaCaseStatusSchema = z.enum(["ATIVO", "ARQUIVADO"]);
export const qaCasePrioritySchema = z.enum(["BAIXA", "MEDIA", "ALTA", "CRITICA"]);
export const qaExecutionResultSchema = z.enum(["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"]);
export const qaPlatformSchema = z.enum(["WEB", "ANDROID", "IOS", "OUTRO"]);

export const qaPlanFormSchema = z.object({
  projectId: z.string().uuid("Projeto obrigatório"),
  name: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  objective: z.string().trim().max(5000).optional().or(z.literal("")),
  scope: z.string().trim().max(5000).optional().or(z.literal("")),
  preconditions: z.string().trim().max(5000).optional().or(z.literal("")),
  status: qaPlanStatusSchema.default("RASCUNHO"),
});

export const qaSuiteFormSchema = z.object({
  planId: z.string().uuid(),
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const qaStepSchema = z.object({
  order: z.number().int().min(1),
  action: z.string().trim().min(1).max(1000),
  expected: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const qaCaseFormSchema = z.object({
  projectId: z.string().uuid(),
  planId: z.string().uuid(),
  suiteId: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  preconditions: z.string().trim().max(5000).optional().or(z.literal("")),
  steps: z.array(qaStepSchema).default([]),
  expectedResult: z.string().trim().max(5000).optional().or(z.literal("")),
  priority: qaCasePrioritySchema.default("MEDIA"),
  category: z.string().trim().max(100).optional().or(z.literal("")),
  status: qaCaseStatusSchema.default("ATIVO"),
});

export const qaExecutionFormSchema = z.object({
  caseId: z.string().uuid(),
  executedAt: z.string().min(1),
  testedVersion: z.string().trim().max(100).optional().or(z.literal("")),
  gitBranch: z.string().trim().max(200).optional().or(z.literal("")),
  environment: z.string().trim().max(100).optional().or(z.literal("")),
  platform: qaPlatformSchema.default("WEB"),
  observations: z.string().trim().max(5000).optional().or(z.literal("")),
  result: qaExecutionResultSchema,
});

export type QaPlanFormValues = z.infer<typeof qaPlanFormSchema>;
export type QaSuiteFormValues = z.infer<typeof qaSuiteFormSchema>;
export type QaCaseFormValues = z.infer<typeof qaCaseFormSchema>;
export type QaExecutionFormValues = z.infer<typeof qaExecutionFormSchema>;
