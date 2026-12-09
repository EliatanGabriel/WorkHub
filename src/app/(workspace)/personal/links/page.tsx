import { desc } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { db } from "@/lib/db/client";
import { savedLinks } from "@/lib/db/schema";
import { archiveSavedLinkAction, createSavedLinkAction, deleteSavedLinkAction, toggleSavedLinkFavoriteAction, updateSavedLinkAction } from "@/modules/links/actions";

export default async function SavedLinksPage({ searchParams }: { searchParams?: Promise<{ q?: string; category?: string; favorites?: string; archived?: string; edit?: string }> }) {
  const sp = (await searchParams) ?? {};
  const rows = await db.select().from(savedLinks).orderBy(desc(savedLinks.updatedAt)).limit(500);
  const q = (sp.q ?? "").toLowerCase();
  const filtered = rows.filter((link) => Boolean(link.archivedAt) === (sp.archived === "true") && (!q || `${link.title} ${link.description ?? ""} ${link.url} ${(Array.isArray(link.tags) ? link.tags : []).join(" ")}`.toLowerCase().includes(q)) && (!sp.category || link.category === sp.category) && (sp.favorites !== "true" || link.favorite));
  const categories = [...new Set(rows.map((l) => l.category).filter((c): c is string => Boolean(c)))].sort();
  const editing = sp.edit ? rows.find((l) => l.id === sp.edit) ?? null : null;

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-semibold">Links salvos</h1><p className="text-sm text-muted-foreground">Biblioteca pessoal de referências, com categorias, tags, favoritos, pesquisa, arquivamento e organização em coleções por categoria.</p></header>

      <section className="rounded-xl border bg-card p-4"><h2 className="mb-3 font-semibold">{editing ? "Editar link" : "Adicionar link"}</h2><form action={editing ? updateSavedLinkAction.bind(null, editing.id) : createSavedLinkAction} className="space-y-3"><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm"><span>Título</span><Input name="title" required maxLength={240} defaultValue={editing?.title} /></label><label className="space-y-1 text-sm"><span>URL</span><Input name="url" type="url" required maxLength={2048} defaultValue={editing?.url} placeholder="https://…" /></label><label className="space-y-1 text-sm"><span>Categoria / coleção</span><Input name="category" maxLength={120} defaultValue={editing?.category ?? ""} list="link-categories" /><datalist id="link-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist></label><label className="space-y-1 text-sm"><span>Tags (separadas por vírgula)</span><Input name="tags" maxLength={500} defaultValue={(Array.isArray(editing?.tags) ? editing.tags : []).join(", ")} /></label></div><label className="space-y-1 text-sm"><span>Descrição</span><Textarea name="description" maxLength={5000} defaultValue={editing?.description ?? ""} rows={2} /></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="favorite" defaultChecked={editing?.favorite ?? false} /> Favorito</label><div className="flex gap-2"><Button type="submit">{editing ? "Salvar" : "Salvar link"}</Button>{editing && <Button type="button" variant="outline" render={<a href="/personal/links" />}>Cancelar edição</Button>}</div></form></section>

      <form className="grid gap-2 rounded-xl border p-3 md:grid-cols-[1fr_180px_150px_auto]"><Input name="q" defaultValue={sp.q} placeholder="Pesquisar título, URL, descrição e tags" /><select name="category" defaultValue={sp.category ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todas as categorias</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select><select name="favorites" defaultValue={sp.favorites ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todos</option><option value="true">Somente favoritos</option></select><Button type="submit" variant="outline">Filtrar</Button></form>

      <div className="flex flex-wrap gap-2"><Button variant={sp.archived !== "true" ? "default" : "outline"} size="sm" render={<a href="/personal/links" />}>Ativos</Button><Button variant={sp.archived === "true" ? "default" : "outline"} size="sm" render={<a href="/personal/links?archived=true" />}>Arquivados</Button></div>

      <div className="grid gap-4 md:grid-cols-2">{filtered.map((link) => <article key={link.id} className="rounded-xl border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate font-semibold">{link.title}</h2><a href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block truncate text-xs text-primary hover:underline">{link.url}</a></div><form action={toggleSavedLinkFavoriteAction.bind(null, link.id, !link.favorite)}><Button type="submit" variant="ghost" size="sm" aria-label="Favoritar">{link.favorite ? "★" : "☆"}</Button></form></div>{link.category && <p className="mt-2 text-xs text-muted-foreground">{link.category}</p>}{link.description && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{link.description}</p>}{(Array.isArray(link.tags) ? link.tags : []).length > 0 && <p className="mt-2 text-xs text-muted-foreground">{(Array.isArray(link.tags) ? link.tags : []).join(" · ")}</p>}<div className="mt-3 flex flex-wrap gap-1"><Button type="button" variant="ghost" size="sm" render={<a href={`/personal/links?edit=${link.id}`} />}>Editar</Button><form action={archiveSavedLinkAction.bind(null, link.id, !link.archivedAt)}><Button type="submit" variant="ghost" size="sm">{link.archivedAt ? "Restaurar" : "Arquivar"}</Button></form><form action={deleteSavedLinkAction.bind(null, link.id)}><Button type="submit" variant="ghost" size="sm">Excluir</Button></form></div></article>)}{!filtered.length && <p className="text-sm text-muted-foreground">Nenhum link encontrado.</p>}</div>
    </div>
  );
}
