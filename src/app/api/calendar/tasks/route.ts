import { NextRequest, NextResponse } from "next/server";
import { assertAccess } from "@/lib/security/access";
import { listTasks } from "@/modules/tasks/service";
import { toDateKey } from "@/lib/dates";
import { listPersonalTasks } from "@/modules/personal/service";

export async function GET(req: NextRequest) {
  await assertAccess();
  try {
    const fromParam = req.nextUrl.searchParams.get("from"); const toParam = req.nextUrl.searchParams.get("to"); const from = fromParam ? new Date(fromParam) : undefined; const to = toParam ? new Date(toParam) : undefined;
    if (req.nextUrl.searchParams.get("space") === "personal") {
      const keyFrom = fromParam ? new Date(fromParam).toISOString().slice(0, 10) : undefined; const keyTo = toParam ? new Date(toParam).toISOString().slice(0, 10) : undefined; const rows = await listPersonalTasks(); const items = rows.filter((task) => Boolean(task.dueDate)).filter((task) => (!keyFrom || task.dueDate! >= keyFrom.slice(0, 10)) && (!keyTo || task.dueDate! < keyTo.slice(0, 10))).map((task) => ({ id: task.id, title: task.title, dueDate: task.dueDate!, dueTime: task.dueTime ?? null, projectName: task.categoryName, status: task.status, href: `/personal/tasks`, relatedTaskId: task.id })); return NextResponse.json({ tasks: items });
    }
    const rows = await listTasks({ sort: "due_asc", dueFrom: from && !Number.isNaN(from.getTime()) ? from : undefined, dueTo: to && !Number.isNaN(to.getTime()) ? to : undefined }); const items = rows.filter(({ task }) => Boolean(task.dueDate)).map(({ task, project }) => ({ id: task.id, title: task.title, dueDate: toDateKey(task.dueDate!), dueTime: task.dueTime ?? null, projectName: project?.name ?? null, status: task.status, href: `/tasks/${task.id}` })); return NextResponse.json({ tasks: items });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Falha ao carregar tarefas" }, { status: 400 }); }
}
