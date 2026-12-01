import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { listProjects } from "@/modules/projects/service";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

const statusLabel: Record<string, string> = { active: "Ativo", paused: "Pausado", completed: "Concluído", archived: "Arquivado" };

export default async function ProjectsPage() {
  const projects = await listProjects();

  return (
    <div className="space-y-6">
      <TutorialHint
        id="projects"
        title="Como usar Projetos"
        steps={[
          { title: "Criar projeto", description: "Clique em 'Novo projeto', preencha nome, identificador e categoria." },
          { title: "Gerenciar", description: "Visualize, edite ou arquive projetos. Acompanhe status e progresso." },
          { title: "Demandas", description: "Cada projeto pode ter demandas (tarefas, bugs, melhorias) vinculadas." },
        ]}
      />
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projetos</h1>
          <p className="text-sm text-muted-foreground">Gerencie projetos e acompanhe vínculos.</p>
        </div>
        <Button render={<Link href="/projects/new" />}><Plus className="size-4" />Novo projeto</Button>
      </div>
      <Card>
        <CardHeader><CardTitle>Todos os projetos</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Atualizado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhum projeto cadastrado.</TableCell></TableRow>
              ) : projects.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium"><Link href={`/projects/${p.id}`} className="hover:underline">{p.name}</Link></TableCell>
                  <TableCell>{p.identifier}</TableCell>
                  <TableCell><Badge variant={p.status === "active" ? "default" : "secondary"}>{statusLabel[p.status] ?? p.status}</Badge></TableCell>
                  <TableCell>{p.category || "—"}</TableCell>
                  <TableCell>{formatDate(p.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
