import { z } from "zod";

export const taskTypeSchema = z.enum(["PROFISSIONAL", "PESSOAL", "ACADEMICO", "OUTRO"]);
export const taskPrioritySchema = z.enum(["BAIXA", "MEDIA", "ALTA", "CRITICA"]);
export const taskStatusSchema = z.enum(["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]);

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida").default("#64748b"),
});

const optionalId = z.string().uuid().optional().or(z.literal(""));

export const taskFormSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  categoryId: optionalId,
  type: taskTypeSchema.default("PROFISSIONAL"),
  projectId: optionalId,
  demandId: optionalId,
  milestoneId: optionalId,
  assigneeId: optionalId,
  parentTaskId: optionalId,
  priority: taskPrioritySchema.default("MEDIA"),
  status: taskStatusSchema.default("A_FAZER"),
  startDate: z.string().optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")),
  dueTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().or(z.literal("")),
  estimatedMinutes: z.coerce.number().int().min(0).max(100000).optional().or(z.literal("")),
  notes: z.string().trim().max(5000).optional().or(z.literal("")),
});

export const taskDependencyTypeSchema = z.enum(["FINISH_TO_START", "START_TO_START", "FINISH_TO_FINISH", "START_TO_FINISH"]);

export const taskDependencyFormSchema = z.object({
  fromTaskId: z.string().uuid(),
  toTaskId: z.string().uuid(),
  type: taskDependencyTypeSchema.default("FINISH_TO_START"),
  lagDays: z.coerce.number().int().min(-365).max(365).default(0),
});

export type TaskDependencyFormValues = z.infer<typeof taskDependencyFormSchema>;

export const calendarEventFormSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  startAt: z.string().min(1),
  endAt: z.string().optional().or(z.literal("")),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  projectId: z.string().uuid().optional().or(z.literal("")),
  type: z.enum(["PESSOAL", "PROFISSIONAL", "OUTRO"]).default("PROFISSIONAL"),
});

export const knowledgeNoteFormSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content: z.string().max(50000).optional().or(z.literal("")),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  projectId: z.string().uuid().optional().or(z.literal("")),
  tags: z.string().trim().max(500).optional().or(z.literal("")),
  isFavorite: z.coerce.boolean().optional().default(false),
});

export const projectIdeaStatusSchema = z.enum(["NOVA", "EM_ANALISE", "APROVADA", "DESCARTADA"]);
export const projectIdeaPrioritySchema = z.enum(["BAIXA", "MEDIA", "ALTA"]);

export const projectIdeaFormSchema = z.object({
  title: z.string().trim().min(3).max(200),
  content: z.string().trim().max(20000).optional().or(z.literal("")),
  projectId: optionalId,
  status: projectIdeaStatusSchema.default("NOVA"),
  priority: projectIdeaPrioritySchema.default("MEDIA"),
  tags: z.string().trim().max(500).optional().or(z.literal("")),
  isFavorite: z.coerce.boolean().optional().default(false),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
export type TaskFormValues = z.infer<typeof taskFormSchema>;
export type CalendarEventFormValues = z.infer<typeof calendarEventFormSchema>;
export type KnowledgeNoteFormValues = z.infer<typeof knowledgeNoteFormSchema>;
export type ProjectIdeaFormValues = z.infer<typeof projectIdeaFormSchema>;
