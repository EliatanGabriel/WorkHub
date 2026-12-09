"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { growthJournal } from "@/lib/db/schema";
import { assertAccess } from "@/lib/security/access";
import { todayKey } from "@/modules/personal/service";
import { addDaysKey } from "@/modules/personal/service";

const reviewSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  wins: z.string().trim().max(5000).optional().or(z.literal("")),
  challenges: z.string().trim().max(5000).optional().or(z.literal("")),
  learnings: z.string().trim().max(5000).optional().or(z.literal("")),
  improvements: z.string().trim().max(5000).optional().or(z.literal("")),
  observations: z.string().trim().max(5000).optional().or(z.literal("")),
  nextWeekPriorities: z.string().trim().max(5000).optional().or(z.literal("")),
});

function s(fd: FormData, key: string): string { return String(fd.get(key) ?? ""); }
function id(): string { return crypto.randomUUID(); }

export async function createWeeklyReviewAction(fd: FormData): Promise<void> {
  await assertAccess();
  const data = reviewSchema.parse({
    weekStart: s(fd, "weekStart") || todayKey(),
    wins: s(fd, "wins"),
    challenges: s(fd, "challenges"),
    learnings: s(fd, "learnings"),
    improvements: s(fd, "improvements"),
    observations: s(fd, "observations"),
    nextWeekPriorities: s(fd, "nextWeekPriorities"),
  });
  const weekEnd = addDaysKey(data.weekStart, 6);
  await db.insert(growthJournal).values({
    id: id(),
    date: data.weekStart,
    title: `Revisão semanal ${data.weekStart} a ${weekEnd}`,
    content: JSON.stringify({ kind: "weekly-review", weekStart: data.weekStart, weekEnd, wins: data.wins || "", challenges: data.challenges || "", learnings: data.learnings || "", improvements: data.improvements || "", observations: data.observations || "", nextWeekPriorities: data.nextWeekPriorities || "" }),
    category: "Revisão semanal",
    favorite: false,
    private: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  revalidatePath("/growth/reviews");
  revalidatePath("/growth/journal");
  revalidatePath("/growth");
  revalidatePath("/dashboard");
}
