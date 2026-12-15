import { z } from "zod";

export const demandTypeSchema = z.enum(["BUG", "MELHORIA", "IMPLEMENTACAO", "TAREFA"]);
export const demandPrioritySchema = z.enum(["BAIXA", "MEDIA", "ALTA", "CRITICA", "URGENTE"]);
export const demandStatusSchema = z.enum(["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]);

const optionalId = z.string().uuid().optional().or(z.literal(""));

export const demandFormSchema = z.object({
  title: z.string().trim().min(3, "Título obrigatório").max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  type: demandTypeSchema,
  projectId: optionalId,
  assigneeId: optionalId,
  milestoneId: optionalId,
  priority: demandPrioritySchema.default("MEDIA"),
  status: demandStatusSchema.default("BACKLOG"),
  dueDate: z.string().optional().or(z.literal("")),
  acceptanceCriteria: z.string().trim().max(5000).optional().or(z.literal("")),
  technicalNotes: z.string().trim().max(5000).optional().or(z.literal("")),
});

export type DemandFormValues = z.infer<typeof demandFormSchema>;
