"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createBugAction } from "@/modules/bugs/actions";
import { BugFormModal, type BugProject, type BugUser } from "./bug-form-modal";

export function BugCreateButton({ projects, users }: { projects: BugProject[]; users: BugUser[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function handleCreate(formData: FormData) {
    const result = await createBugAction(formData);
    router.push(`/bugs/${result.id}`);
    router.refresh();
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} className="shrink-0">+ Novo bug</Button>
      <BugFormModal open={open} onClose={() => setOpen(false)} mode="create" projects={projects} users={users} onSubmit={handleCreate} submitLabel="Criar bug" />
    </>
  );
}