import { and, desc, eq, like } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityReports, type ActivityReportCategory } from "@/lib/db/schema";
import { activityReportCategoryValues } from "@/lib/db/schema/spaces";

export type ActivityReport = typeof activityReports.$inferSelect;

export const activityReportCategories = activityReportCategoryValues;

export function isActivityReportCategory(value: string): value is ActivityReportCategory {
  return (activityReportCategoryValues as readonly string[]).includes(value);
}

export async function listActivityReports(filters: { q?: string; category?: string } = {}) {
  const conditions = [];
  const query = filters.q?.trim();
  if (query) conditions.push(like(activityReports.title, `%${query}%`));
  if (filters.category && isActivityReportCategory(filters.category)) conditions.push(eq(activityReports.category, filters.category));

  return db
    .select()
    .from(activityReports)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(activityReports.activityDate), desc(activityReports.createdAt));
}

export async function getActivityReport(id: string): Promise<ActivityReport | null> {
  const [report] = await db.select().from(activityReports).where(eq(activityReports.id, id)).limit(1);
  return report ?? null;
}

export type ActivityReportSummary = {
  total: number;
  createdThisMonth: number;
  lastActivityRegisteredAt: Date | null;
};

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export async function getActivityReportSummary(): Promise<ActivityReportSummary> {
  const reports = await listActivityReports();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const lastActivityRegisteredAt = reports.reduce<Date | null>((latest, report) => {
    const createdAt = asDate(report.createdAt);
    return !latest || createdAt > latest ? createdAt : latest;
  }, null);

  return {
    total: reports.length,
    createdThisMonth: reports.filter((report) => asDate(report.createdAt) >= monthStart).length,
    lastActivityRegisteredAt,
  };
}
