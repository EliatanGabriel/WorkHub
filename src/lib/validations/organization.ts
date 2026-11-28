import { z } from "zod";

export const taskTypeSchema = z.enum(["PROFISSIONAL", "PESSOAL", "ACADEMICO", "OUTRO"]);
export const taskPrioritySchema = z.enum(["BAIXA", "MEDIA", "ALTA", "CRITICA"]);
export const taskStatusSchema = z.enum(["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]);

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida").default("#64748b"),
});

export const taskFormSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  type: taskTypeSchema.default("PROFISSIONAL"),
  projectId: z.string().uuid().optional().or(z.literal("")),
  priority: taskPrioritySchema.default("MEDIA"),
  status: taskStatusSchema.default("A_FAZER"),
  startDate: z.string().optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")),
  dueTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().or(z.literal("")),
  estimatedMinutes: z.coerce.number().int().min(0).max(100000).optional().or(z.literal("")),
  notes: z.string().trim().max(5000).optional().or(z.literal("")),
});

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

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
export type TaskFormValues = z.infer<typeof taskFormSchema>;
export type CalendarEventFormValues = z.infer<typeof calendarEventFormSchema>;
export type KnowledgeNoteFormValues = z.infer<typeof knowledgeNoteFormSchema>;
