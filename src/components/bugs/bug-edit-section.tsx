"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteBugAction, updateBugFullAction } from "@/modules/bugs/actions";
import { BugFormModal, type BugFormValue, type BugProject, type BugUser } from "./bug-form-modal";

export function BugEditSection({ id, value, projects, users }: { id: string; value: BugFormValue; projects: BugProject[]; users: BugUser[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function handleUpdate(formData: FormData) { await updateBugFullAction(id, formData); router.refresh(); }

  async function handleDelete() {
    if (typeof window !== "undefined" && !window.confirm("Excluir este bug definitivamente? Evidências e histórico serão removidos.")) return;
    await deleteBugAction(id);
    router.push("/bugs");
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>Editar</Button>
      </div>
      <BugFormModal open={open} onClose={() => setOpen(false)} mode="edit" value={value} projects={projects} users={users} onSubmit={handleUpdate} onDelete={handleDelete} submitLabel="Salvar alterações" />
    </>
  );
}