import { z } from "zod";

export const themeValues = ["light", "dark", "system"] as const;
export const taskSortValues = ["due_asc", "due_desc", "priority_desc", "created_desc"] as const;
export const weekStartValues = ["sunday", "monday"] as const;

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatório").max(80),
  email: z.string().trim().email("E-mail inválido").or(z.literal("")),
  role: z.string().trim().max(80).optional().or(z.literal("")),
});

export const localeValues = ["pt-BR", "en"] as const;

export const preferencesSchema = z.object({
  theme: z.enum(themeValues),
  locale: z.enum(localeValues).default("pt-BR"),
});

export const systemSchema = z.object({
  defaultTaskSort: z.enum(taskSortValues),
  weekStartsOn: z.enum(weekStartValues),
});

export const retentionPolicyDefaults = {
  enabled: true,
  retentionDays: 30,
  minBackups: 1,
};

export const retentionPolicySchema = z.object({
  enabled: z.boolean().default(true),
  retentionDays: z.coerce.number().int().min(1).max(365).default(30),
  minBackups: z.coerce.number().int().min(1).default(1),
});

export const settingsSchema = z.object({
  profile: profileSchema,
  preferences: preferencesSchema,
  system: systemSchema,
  retentionPolicy: retentionPolicySchema.optional(),
});

export type SettingsValues = z.infer<typeof settingsSchema>;
