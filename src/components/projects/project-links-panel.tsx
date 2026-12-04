import { GitBranch, Rocket, BookOpen, Palette, Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PROJECT_LINK_TYPES, type ProjectLinkItem, type ProjectLinkType } from "@/components/projects/project-link-types";

const ICONS: Record<ProjectLinkType, typeof GitBranch> = {
  REPO: GitBranch,
  DEPLOY: Rocket,
  DOCS: BookOpen,
  DESIGN: Palette,
  OTHER: Link2,
};

export function ProjectLinksPanel({
  projectId,
  links,
  createAction,
  deleteAction,
}: {
  projectId: string;
  links: ProjectLinkItem[];
  createAction: (formData: FormData) => Promise<void>;
  deleteAction: (id: string, projectId: string) => Promise<void>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Link2 className="size-4" /> Links do projeto</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {links.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum link cadastrado. Adicione repositório, deploy, documentação ou design.</p>
        ) : (
          <ul className="space-y-2" aria-label="Links do projeto">
            {links.map((link) => {
              const Icon = ICONS[link.type] ?? Link2;
              return (
                <li key={link.id} className="flex items-center gap-3 rounded-md border border-border/60 px-3 py-2 text-sm">
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <Badge variant="outline" className="shrink-0">{PROJECT_LINK_TYPES[link.type] ?? link.type}</Badge>
                  <a href={link.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate underline-offset-4 hover:underline" aria-label={`${link.label} (abre em nova aba)`}>
                    {link.label}
                  </a>
                  <form action={deleteAction.bind(null, link.id, projectId)}>
                    <Button type="submit" size="icon" variant="ghost" aria-label={`Excluir link ${link.label}`}>
                      <Trash2 className="size-4" />
                    </Button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
        <form action={createAction} className="grid gap-2 border-t border-border/50 pt-4 sm:grid-cols-[130px_1fr_1.6fr_auto]">
          <input type="hidden" name="projectId" value={projectId} />
          <label className="sr-only" htmlFor="link-type">Tipo do link</label>
          <select id="link-type" name="type" defaultValue="REPO" className="h-9 rounded-md border border-border/70 bg-background px-2 text-sm" aria-label="Tipo do link">
            {(Object.keys(PROJECT_LINK_TYPES) as ProjectLinkType[]).map((type) => (
              <option key={type} value={type}>{PROJECT_LINK_TYPES[type]}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="link-label">Rótulo</label>
          <Input id="link-label" name="label" placeholder="Rótulo (ex.: GitHub)" required maxLength={80} />
          <label className="sr-only" htmlFor="link-url">URL</label>
          <Input id="link-url" name="url" type="url" placeholder="https://..." required />
          <Button type="submit" size="sm" variant="secondary">Adicionar</Button>
        </form>
      </CardContent>
    </Card>
  );
}
