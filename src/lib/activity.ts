import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";

export async function logActivity(input: { action: string; entityType: string; entityId?: string | null; metadata?: unknown }) {
  try {
    await db.insert(activityLogs).values({
      id: crypto.randomUUID(),
      userId: null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    });
  } catch {
    // Activity logging should not break core flows.
  }
}
