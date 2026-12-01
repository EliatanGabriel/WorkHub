"use server";
import { assertAccess } from "@/lib/security/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { calendarEventFormSchema } from "@/lib/validations/organization";
import { createCalendarEvent, deleteCalendarEvent, updateCalendarEvent } from "./service";

function s(fd: FormData, k: string) { return String(fd.get(k) ?? ""); }
function parse(fd: FormData) { return calendarEventFormSchema.parse({ title: s(fd,"title"), description: s(fd,"description"), startAt: s(fd,"startAt"), endAt: s(fd,"endAt"), categoryId: s(fd,"categoryId"), projectId: s(fd,"projectId"), type: s(fd,"type")||"PROFISSIONAL" }); }
function rev() { revalidatePath("/calendar"); revalidatePath("/dashboard"); }

export async function createCalendarEventAction(fd: FormData) {
  await assertAccess(); const id = await createCalendarEvent(parse(fd)); rev(); redirect(`/calendar?event=${id}`); }

export async function createCalendarEventInlineAction(fd: FormData) {
  await assertAccess();
  const id = await createCalendarEvent(parse(fd));
  rev();
  return id;
}
export async function updateCalendarEventAction(id: string, fd: FormData) {
  await assertAccess(); await updateCalendarEvent(id, parse(fd)); rev(); redirect(`/calendar?event=${id}`); }
export async function deleteCalendarEventAction(id: string) {
  await assertAccess(); await deleteCalendarEvent(id); rev(); redirect("/calendar"); }
