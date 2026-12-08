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

export const calendarRecurrenceSchema = z.object({
  freq: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]).default("DAILY"),
  interval: z.coerce.number().int().min(1).max(365).default(1),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  until: z.string().trim().optional().or(z.literal("")),
  count: z.coerce.number().int().min(1).max(1000).optional(),
});

export const calendarReminderSchema = z.object({
  minutesBefore: z.coerce.number().int().min(0).max(40320),
});

export const calendarParticipantSchema = z.object({
  name: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.string().trim().email("E-mail inválido").max(200),
});

export const calendarEventFormSchema = z.object({
  title: z.string().trim().min(1, "Título obrigatório").max(200),
  description: z.string().trim().max(10000).optional().or(z.literal("")),
  location: z.string().trim().max(500).optional().or(z.literal("")),
  startAt: z.string().min(1),
  endAt: z.string().optional().or(z.literal("")),
  allDay: z.coerce.boolean().optional().default(false),
  timeZone: z.string().trim().min(1).max(100).optional().default("America/Sao_Paulo"),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  projectId: z.string().uuid().optional().or(z.literal("")),
  calendarId: z.string().trim().max(100).optional().or(z.literal("")),
  type: z.enum(["PESSOAL", "PROFISSIONAL", "OUTRO"]).default("PROFISSIONAL"),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida").optional().or(z.literal("")),
  recurrence: calendarRecurrenceSchema.nullable().optional(),
  reminders: z.array(calendarReminderSchema).max(20).optional().default([]),
  participants: z.array(calendarParticipantSchema).max(100).optional().default([]),
  relatedTaskId: z.string().uuid().optional().or(z.literal("")),
}).superRefine((value, ctx) => {
  const start = new Date(value.startAt);
  if (Number.isNaN(start.getTime())) ctx.addIssue({ code: "custom", path: ["startAt"], message: "Data de início inválida" });
  if (value.endAt) {
    if (value.allDay && /^\d{4}-\d{2}-\d{2}$/.test(value.startAt) && /^\d{4}-\d{2}-\d{2}$/.test(value.endAt)) {
      if (value.endAt < value.startAt) ctx.addIssue({ code: "custom", path: ["endAt"], message: "Término deve ser igual ou posterior ao início" });
    } else {
      const end = new Date(value.endAt);
      if (Number.isNaN(end.getTime())) ctx.addIssue({ code: "custom", path: ["endAt"], message: "Data de término inválida" });
      else if (!Number.isNaN(start.getTime()) && end.getTime() <= start.getTime()) ctx.addIssue({ code: "custom", path: ["endAt"], message: "Término deve ser depois do início" });
    }
  }
  if (value.recurrence?.until) {
    const until = value.recurrence.until.length === 10 ? new Date(`${value.recurrence.until}T23:59:59.999`) : new Date(value.recurrence.until);
    if (Number.isNaN(until.getTime())) ctx.addIssue({ code: "custom", path: ["recurrence", "until"], message: "Data final inválida" });
  }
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
export type ProjectIdeaFormValues = z.infer<typeof projectIdeaFormSchema>;
