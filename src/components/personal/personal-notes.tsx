"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createPersonalNoteAction, deletePersonalNoteAction, togglePersonalNoteArchivedAction, togglePersonalNoteFavoriteAction } from "@/modules/personal/actions";
import { listPersonalNotes, listPersonalNoteCategories } from "@/modules/personal/service";
import { Search, CheckCircle2, X, ChevronDown, ChevronRight } from "lucide-react";

type Note = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  favorite: boolean;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function NoteCard({ note }: { note: Note }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="rounded-lg border bg-card p-3 transition-colors hover:border-border">
      <header className="flex items-center gap-3">
        <h3 className="text-sm font-medium truncate">{note.title}</h3>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          aria-label={expanded ? "Recolher" : "Expandir"}
        >
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </header>
      {expanded && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">{note.category || "Sem categoria"}</p>
          {note.favorite && (
            <button
              type="button"
              onClick={() => togglePersonalNoteFavoriteAction(note.id, !note.favorite)}
              className="shrink-0 rounded-md p-1.5 text-primary hover:text-primary"
              aria-label="Alternar favorito"
            >
              <span className="size-4" />
            </button>
          )}
          {note.archived && (
            <button
              type="button"
              onClick={() => togglePersonalNoteArchivedAction(note.id, !note.archived)}
              className="shrink-0 rounded-md p-1.5 text-muted hover:text-muted"
              aria-label="Alternar arquivado"
            >
              <span className="size-4" />
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export function PersonalNotes({ notes, pathname }: { notes: Note[]; pathname: string }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [archivedOnly, setArchivedOnly] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!createOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCreateOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen]);

  const categories = useMemo(
    () => [...new Set(notes.map((n) => n.category).filter((value): value is string => Boolean(value)))].sort(),
    [notes]
  );

  const filtered = notes.filter((note) => {
    if (categoryFilter && note.category !== categoryFilter) return false;
    if (favoritesOnly && !note.favorite) return false;
    if (archivedOnly && !note.archived) return false;
    const normalized = query.trim().toLowerCase();
    return (
      !normalized ||
      note.title.toLowerCase().includes(normalized) ||
      (note.content && note.content.toLowerCase().includes(normalized))
    );
  });

  const summary = {
    total: notes.length,
    favorites: notes.filter((n) => n.favorite).length,
    archived: notes.filter((n) => n.archived).length,
  };

  async function handleCreate(formData: FormData) {
    await createPersonalNoteAction(formData);
    setCreateOpen(false);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notas pessoais</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Anotações rápidas, categorias, pesquisa, tags e organização.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">
          + Nova nota
        </Button>
      </header>

      <section className="rounded-xl border bg-card p-3">
        <div className="grid gap-2 lg:grid-cols-[1fr_1fr_1fr]">
          <div>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar notas"
              className="pl-9"
              aria-label="Pesquisar notas"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            aria-label="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFavoritesOnly((v) => !v)}
            className="flex items-center gap-1.5 text-sm"
          >
            Favoritos
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setArchivedOnly((v) => !v)}
            className="flex items-center gap-1.5 text-sm"
          >
            Arquivados
          </Button>
        </div>
      </section>

      <section aria-label="Minhas notas" className="space-y-3">
        {filtered.length ? (
          filtered.map((note) => <NoteCard key={note.id} note={note} />)
        ) : (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <Search className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">
              {notes.length ? "Nenhuma nota encontrada." : "Você ainda não possui notas."}
            </p>
            {!notes.length && (
              <Button type="button" size="sm" className="mt-3">
                Criar minha primeira nota
              </Button>
            )}
          </div>
        )}
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={() => setCreateOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-note-title"
            className="w-full max-w-xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 id="new-note-title" className="text-lg font-semibold">
                  Nova nota
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Anote rapidamente e organize depois.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreateOpen(false)}
                aria-label="Fechar"
              >
                <X className="size-4" />
              </Button>
            </div>
            <form action={handleCreate} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Título</span>
                  <Input
                    name="title"
                    required
                    placeholder="Ex.: Idee para o projeto"
                    autoFocus
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Conteúdo</span>
                  <Textarea name="content" placeholder="Digite sua anotação..." />
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Categoria</span>
                  <Input name="category" placeholder="Categoria" />
                </label>
              </div>
              <details className="rounded-lg border bg-muted/20 px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium">Mais opções</summary>
                <div className="mt-3 space-y-3 border-t pt-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Tags</span>
                    <Input name="tags" placeholder="Tags separadas por vírgula" />
                  </label>
                </div>
              </details>
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit"><CheckCircle2 className="size-4" /> Salvar nota</Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}