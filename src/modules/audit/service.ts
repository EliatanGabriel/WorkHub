import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";
import { desc, eq, and } from "drizzle-orm";

export type AuditEntry = {
  id: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
};

export async function logAudit(entry: {
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}) {
  await db.insert(activityLogs).values({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    userId: entry.userId || null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId || null,
    metadata: entry.metadata || null,
  });
}

export async function getAuditTrail(opts?: {
  entityType?: string;
  entityId?: string;
  limit?: number;
}): Promise<AuditEntry[]> {
  const conditions = [];
  if (opts?.entityType) conditions.push(eq(activityLogs.entityType, opts.entityType));
  if (opts?.entityId) conditions.push(eq(activityLogs.entityId, opts.entityId));

  const rows = await db
    .select()
    .from(activityLogs)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(activityLogs.createdAt))
    .limit(opts?.limit || 50);

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    action: r.action,
    entityType: r.entityType,
    entityId: r.entityId,
    metadata: r.metadata as Record<string, unknown> | null,
    createdAt: r.createdAt,
  }));
}