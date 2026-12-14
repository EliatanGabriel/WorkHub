import { z } from "zod";

export const projectStatusSchema = z.enum(["not_started", "active", "paused", "completed", "archived"]);

export const projectFormSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatório").max(120),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  identifier: z.string().trim().min(2).max(20).regex(/^[A-Z0-9_-]+$/, "Use A-Z, 0-9, _ ou -"),
  category: z.string().trim().max(80).optional().or(z.literal("")),
  status: projectStatusSchema.default("active"),
  technologies: z.string().trim().optional().or(z.literal("")),
  link1: z.string().trim().url("URL inválida").optional().or(z.literal("")),
  link2: z.string().trim().url("URL inválida").optional().or(z.literal("")),
  link3: z.string().trim().url("URL inválida").optional().or(z.literal("")),
  startDate: z.string().optional().or(z.literal("")),
  endDate: z.string().optional().or(z.literal("")),
  notes: z.string().trim().max(5000).optional().or(z.literal("")),
  problem: z.string().trim().max(5000).optional().or(z.literal("")),
  mainObjective: z.string().trim().max(5000).optional().or(z.literal("")),
  targetAudience: z.string().trim().max(2000).optional().or(z.literal("")),
  projectType: z.string().trim().max(120).optional().or(z.literal("")),
  businessModel: z.string().trim().max(120).optional().or(z.literal("")),
});

export const projectLinkTypeSchema = z.enum(["REPO", "DEPLOY", "DOCS", "DESIGN", "OTHER"]);

export const projectLinkFormSchema = z.object({
  projectId: z.string().uuid("Projeto obrigatório"),
  type: projectLinkTypeSchema.default("OTHER"),
  label: z.string().trim().min(1, "Rótulo obrigatório").max(80),
  url: z.string().trim().url("URL inválida"),
});

export const milestoneFormSchema = z.object({
  projectId: z.string().uuid("Projeto obrigatório"),
  name: z.string().trim().min(2, "Nome obrigatório").max(120),
  goal: z.string().trim().max(2000).optional().or(z.literal("")),
  kind: z.enum(["MILESTONE", "SPRINT"]).default("MILESTONE"),
  status: z.enum(["PLANEJADA", "ATIVA", "CONCLUIDA", "CANCELADA"]).default("PLANEJADA"),
  startDate: z.string().optional().or(z.literal("")),
  endDate: z.string().optional().or(z.literal("")),
});

export type ProjectFormValues = z.infer<typeof projectFormSchema>;
export type ProjectLinkFormValues = z.infer<typeof projectLinkFormSchema>;
export type MilestoneFormValues = z.infer<typeof milestoneFormSchema>;

export function parseTechnologies(input?: string | null): string[] {
  if (!input) return [];
  return input.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);
}
