import { z } from "zod";

const optionalId = z.string().uuid().optional().or(z.literal(""));
const optionalDate = z.string().optional().or(z.literal(""));

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  limit: z.coerce.number().int().min(1).max(50).default(8),
});

export const inboxKindSchema = z.enum(["IDEA", "TASK", "REMINDER", "NOTE"]);

export const inboxFormSchema = z.object({
  kind: inboxKindSchema.default("NOTE"),
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().max(5000).optional().or(z.literal("")),
  projectId: optionalId,
  dueDate: optionalDate,
});

export const recurrenceFrequencySchema = z.enum(["DAILY", "WEEKLY", "MONTHLY", "CUSTOM"]);

export const recurrenceFormSchema = z.object({
  taskId: z.string().uuid(),
  frequency: recurrenceFrequencySchema.default("DAILY"),
  intervalCount: z.coerce.number().int().min(1).max(365).default(1),
  weekdays: z.string().optional().or(z.literal("")),
  monthDay: z.coerce.number().int().min(1).max(31).optional().or(z.literal("")),
  customDays: z.string().optional().or(z.literal("")),
  startDate: z.string().min(1),
  endDate: optionalDate,
  active: z.coerce.boolean().default(true),
});

export const timeEntryFormSchema = z.object({
  taskId: optionalId,
  projectId: optionalId,
  demandId: optionalId,
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  date: z.string().min(1),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export const notificationPreferencesSchema = z.object({
  deadlines: z.coerce.boolean().default(true),
  pendingTasks: z.coerce.boolean().default(true),
  projectEvents: z.coerce.boolean().default(true),
  daysAhead: z.coerce.number().int().min(0).max(90).default(3),
  emailEnabled: z.coerce.boolean().default(false),
  emailTo: z.string().trim().email("E-mail inválido").optional().or(z.literal("")),
  webhookEnabled: z.coerce.boolean().default(false),
  webhookUrl: z.string().trim().url("URL inválida").optional().or(z.literal("")),
  pushEnabled: z.coerce.boolean().default(false),
});

export const automationSettingsSchema = z.object({
  enabledByDefault: z.coerce.boolean().default(false),
  canRunInServerlessCron: z.coerce.boolean().default(true),
});

export const importPayloadSchema = z.object({
  type: z.enum(["projects", "demands"]),
  data: z.array(z.unknown()).min(1).max(5000),
  dryRun: z.boolean().optional().default(false),
});

export const userFormSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatório").max(120),
  email: z.string().trim().email("E-mail inválido").max(200),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
  active: z.coerce.boolean().default(true),
});

export type UserFormValues = z.infer<typeof userFormSchema>;

export const releaseFormSchema = z.object({
  projectId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  number: z.string().trim().max(40).optional().or(z.literal("")),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  status: z.enum(["PLANNED", "IN_PROGRESS", "RELEASED", "CANCELLED"]).default("PLANNED"),
  targetDate: optionalDate,
  changelog: z.string().trim().max(20000).optional().or(z.literal("")),
});

export const releaseChecklistFormSchema = z.object({
  versionId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
});

export const bugUpdateSchema = z.object({
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  status: z.enum(["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]),
  resolutionNotes: z.string().trim().max(5000).optional().or(z.literal("")),
  versionId: optionalId,
});

export const workflowStageFormSchema = z.object({
  projectId: optionalId,
  entityType: z.enum(["DEMAND", "TASK"]).default("DEMAND"),
  name: z.string().trim().min(1).max(80),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#64748b"),
  isFinal: z.coerce.boolean().default(false),
});

export const goalFormSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  type: z.enum(["PAGES", "BOOLEAN"]).default("PAGES"),
  scope: z.enum(["PERSONAL", "PROJECT"]).default("PERSONAL"),
  projectId: optionalId,
  category: z.string().trim().max(60).optional().or(z.literal("")),

  startDate: optionalDate,
  dueDate: optionalDate,
});

export type GoalFormValues = z.infer<typeof goalFormSchema>;
export const goalProgressSchema = z.object({
  goalId: z.string().uuid(),
  value: z.coerce.number().int().min(0).max(1000000),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type GoalProgressInput = z.infer<typeof goalProgressSchema>;

export const templateFormSchema = z.object({
  kind: z.enum(["PROJECT", "DEMAND", "TEST_PLAN", "TEST_CASE", "CHECKLIST"]),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  payload: z.string().trim().max(20000).optional().or(z.literal("{}")),
});

export type InboxFormValues = z.infer<typeof inboxFormSchema>;
export type RecurrenceFormValues = z.infer<typeof recurrenceFormSchema>;
export type TimeEntryFormValues = z.infer<typeof timeEntryFormSchema>;
export type NotificationPreferences = z.infer<typeof notificationPreferencesSchema>;
export type ReleaseFormValues = z.infer<typeof releaseFormSchema>;
export type BugUpdateValues = z.infer<typeof bugUpdateSchema>;
export type WorkflowStageFormValues = z.infer<typeof workflowStageFormSchema>;
export const dashboardWidgetKeys = ["summary", "metrics", "charts", "activity", "agenda"] as const;
export const dashboardSettingsSchema = z.object({
  widgets: z.array(z.enum(dashboardWidgetKeys)).min(1).max(dashboardWidgetKeys.length).default([...dashboardWidgetKeys]),
});
export type DashboardSettings = z.infer<typeof dashboardSettingsSchema>;
export type TemplateFormValues = z.infer<typeof templateFormSchema>;