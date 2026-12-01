import Link from "next/link";
import { Plus, Star, Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listKnowledgeNotes } from "@/modules/knowledge/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { listProjects } from "@/modules/projects/service";
import { archiveKnowledgeNoteAction, toggleKnowledgeFavoriteAction } from "@/modules/knowledge/actions";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<Record<string,string|undefined>> }) {
  await ensureDefaultCategories();
  const sp = await searchParams;
  const [rows, categories, projects] = await Promise.all([listKnowledgeNotes({ q: sp.q, categoryId: sp.categoryId, projectId: sp.projectId, favorites: sp.favorites === "1", archived: sp.archived === "1" }), listCategories({ includeArchived: true }), listProjects()]);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="knowledge"
        title="Como usar Base de Conhecimento"
        steps={[
          { title: "Criar nota", description: "Clique em 'Nova nota', escreva em Markdown e vincule a um projeto." },
          { title: "Buscar", description: "Use a busca e filtros de categoria para encontrar notas." },
          { title: "Favoritar", description: "Marque notas importantes como favoritas para acesso rápido." },
        ]}
      />
      <div className="flex items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Base de conhecimento</h1><p className="text-sm text-muted-foreground">Notas e documentação em Markdown.</p></div><Button render={<Link href="/knowledge/new" />}><Plus className="size-4" />Nova nota</Button></div>
      <Card><CardContent className="pt-6"><form className="flex flex-wrap gap-3 items-end">
        <Input name="q" placeholder="Buscar título/conteúdo" defaultValue={sp.q ?? ""} className="w-64" />
        <select name="categoryId" defaultValue={sp.categoryId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Categoria</option>{categories.filter(c=>!c.archivedAt).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="projectId" defaultValue={sp.projectId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Projeto</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" name="favorites" value="1" defaultChecked={sp.favorites==="1"} />Favoritos</label>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" name="archived" value="1" defaultChecked={sp.archived==="1"} />Arquivados</label>
        <Button type="submit" variant="secondary">Filtrar</Button>
      </form></CardContent></Card>
      <Card><CardHeader><CardTitle>Notas</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Projeto</TableHead><TableHead>Categoria</TableHead><TableHead>Tags</TableHead><TableHead>Atualizado</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader><TableBody>
        {rows.map(({ note, project, category }) => { const fav = toggleKnowledgeFavoriteAction.bind(null, note.id, !note.isFavorite); const arch = archiveKnowledgeNoteAction.bind(null, note.id); return (
          <TableRow key={note.id}><TableCell className="font-medium"><Link href={`/knowledge/${note.id}`} className="hover:underline">{note.title}</Link>{note.isFavorite && <Star className="inline size-3 ml-2 fill-current" />}</TableCell><TableCell>{project?.name ?? "—"}</TableCell><TableCell>{category?.name ?? "—"}</TableCell><TableCell className="space-x-1">{(note.tags as string[]).slice(0,3).map(t=><Badge key={t} variant="outline">{t}</Badge>)}</TableCell><TableCell>{formatDate(note.updatedAt)}</TableCell><TableCell><div className="flex gap-1"><form action={fav}><Button type="submit" size="sm" variant="ghost"><Star className="size-4" /></Button></form><form action={arch}><Button type="submit" size="sm" variant="ghost" disabled={!!note.archivedAt}><Archive className="size-4" /></Button></form></div></TableCell></TableRow>
        ); })}
        {rows.length===0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhuma nota encontrada.</TableCell></TableRow>}
      </TableBody></Table></CardContent></Card>
    </div>
  );
}
