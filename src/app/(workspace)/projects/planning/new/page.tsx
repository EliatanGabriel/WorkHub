import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createProjectWithPlanningAction } from "@/modules/project-planning/actions";
import { NewProjectPlanningForm } from "@/components/project-planning/new-project-planning-form";

export default function NewProjectPlanningPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Novo projeto</h1>
          <p className="mt-1 text-sm text-muted-foreground">Cadastre a ideia inicial. As demais seções serão preenchidas no planejamento.</p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/projects/planning" />}>
          <ArrowLeft className="size-4" /> Voltar
        </Button>
      </div>
      <NewProjectPlanningForm action={createProjectWithPlanningAction} />
    </div>
  );
}
