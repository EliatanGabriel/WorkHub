"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { timeEntryFormSchema } from "@/lib/validations/workhub2";
import { addManualEntry, deleteTimeEntry, pauseTimer, recordPomodoroSession, resumeTimer, startTimer, stopTimer } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }
function refresh() { revalidatePath("/time"); revalidatePath("/dashboard"); revalidatePath("/reports/productivity"); }

export async function startTimerAction(fd: FormData) {
  await assertAccess();
  const id = await startTimer({ taskId: field(fd, "taskId"), projectId: field(fd, "projectId"), description: field(fd, "description") });
  await logActivity({ action: "started", entityType: "timer", entityId: id });
  refresh();
}

export async function pauseTimerAction(id: string) {
  await assertAccess();
  await pauseTimer(id);
  refresh();
}

export async function resumeTimerAction(id: string) {
  await assertAccess();
  await resumeTimer(id);
  refresh();
}

export async function stopTimerAction(id: string) {
  await assertAccess();
  await stopTimer(id);
  refresh();
}

export async function addManualTimeAction(fd: FormData) {
  await assertAccess();
  const data = timeEntryFormSchema.parse({
    taskId: field(fd, "taskId"),
    projectId: field(fd, "projectId"),
    demandId: field(fd, "demandId"),
    description: field(fd, "description"),
    date: field(fd, "date"),
    startTime: field(fd, "startTime"),
    endTime: field(fd, "endTime"),
  });
  const id = await addManualEntry(data);
  await logActivity({ action: "created", entityType: "time_entry", entityId: id, metadata: { durationMinutes: data.startTime, description: data.description } });
  refresh();
}

export async function logPomodoroSessionAction(input: { minutes: number; projectId?: string; taskId?: string; description?: string }) {
  await assertAccess();
  try {
    const id = await recordPomodoroSession(input);
    await logActivity({ action: "created", entityType: "time_entry", entityId: id, metadata: { source: "POMODORO", minutes: input.minutes } });
    refresh();
    revalidatePath("/time");
    return { ok: true as const, id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Falha ao registrar pomodoro" };
  }
}

export async function deleteTimeEntryAction(id: string) {
  await assertAccess();
  await deleteTimeEntry(id);
  refresh();
}
