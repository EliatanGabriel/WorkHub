"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createPersonalNoteAction,
  deletePersonalNoteAction,
  togglePersonalNoteArchivedAction,
  togglePersonalNoteFavoriteAction,
  updatePersonalNoteAction,
} from "@/modules/personal/actions";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Pencil,
  Search,
  Star,
  StarOff,
  Tag,
  Trash2,
  X,
} from "lucide-react";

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

function todayKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-medium text-muted-foreground">{children}</span>;
}

function NoteCard({ note, onEdit }: { note: Note; onEdit: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const createdAt = new Date(note.createdAt).toLocaleString("pt-BR");
  const updatedAt = new Date(note.updatedAt).toLocaleString("pt-BR");

  return (
    <article className={`rounded-lg border bg-card px-3 py-2.5 transition-colors hover:border-border ${note.archived ? "opacity-65" : ""}`}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setExpanded((value) => !value)} className="min-w-0 flex-1 text-left" aria-expanded={expanded}>
          <span className="block truncate text-sm font-medium">{note.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Tag className="size-3" aria-hidden={true} />
              {note.category || "Sem categoria"}
            </span>
            {note.favorite && <span className="inline-flex items-center gap-1 text-primary">★ Favorito</span>}
            <span>Criada {createdAt}</span>
            <span>Atualizada {updatedAt}</span>
          </span>
        </button>

        {note.content && (
          <span className="hidden max-w-[240px] shrink-0 truncate text-[11px] text-muted-foreground lg:inline-block">
            {note.content.replace(/\s+/g, " ").slice(0, 60)}
          </span>
        )}

        <form action={togglePersonalNoteFavoriteAction.bind(null, note.id, !note.favorite)} className="shrink-0">
          <Button type="submit" variant="ghost" size="sm" aria-label={note.favorite ? "Remover favorito" : "Favoritar"}>
            {note.favorite ? <Star className="size-3.5 fill-primary text-primary" /> : <StarOff className="size-3.5" />}
          </Button>
        </form>

        <button type="button" onClick={() => setExpanded((value) => !value)} className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label={expanded ? "Recolher" : "Expandir"}>
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>

        <details className="group relative shrink-0">
          <summary className="cursor-pointer list-none rounded-md p-1.5 text-muted-foreground hover:bg-muted [&::-webkit-details-marker]:hidden" aria-label="Ações da nota">
            <span className="block px-1 text-sm leading-none">⋯</span>
          </summary>
          <div className="absolute right-0 z-20 mt-1 w-40 space-y-1 rounded-lg border bg-popover p-1.5 shadow-lg">
            <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={onEdit}>
              <Pencil className="size-3.5" /> Editar
            </button>
            <form action={togglePersonalNoteArchivedAction.bind(null, note.id, !note.archived)}>
              <Button type="submit" variant="ghost" size="sm" className="w-full justify-start">
                {note.archived ? "Restaurar" : "Arquivar"}
              </Button>
            </form>
            <form action={deletePersonalNoteAction.bind(null, note.id)}>
              <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-destructive hover:text-destructive"><Trash2 className="size-3.5" /> Excluir</Button>
            </form>
          </div>
        </details>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 border-t pt-3">
          {note.content ? (
            <p className="whitespace-pre-wrap leading-6 text-sm text-muted-foreground">{note.content}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Sem conteúdo.</p>
          )}
        </div>
      )}
    </article>
  );
}

function NoteFormModal({
  note,
  categories,
  mode,
  onClose,
  action,
}: {
  note?: Note;
  categories: string[];
  mode: "create" | "edit";
  onClose: () => void;
  action: (formData: FormData) => Promise<void>;
}) {
  const titleId = mode === "create" ? "new-personal-note-title" : `edit-note-${note?.id}`;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} className="w-full max-w-xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold">{mode === "create" ? "Nova nota" : "Editar nota"}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Anotação rápida com categoria e favorito.</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Fechar"><X className="size-4" /></Button>
        </div>

        <form action={action} key={note?.id ?? "create"} className="space-y-4">
          <div className="grid gap-3">
            <label className="space-y-1.5">
              <FieldLabel>Título</FieldLabel>
              <Input name="title" required defaultValue={note?.title ?? ""} placeholder="Título" autoFocus maxLength={240} />
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Conteúdo</FieldLabel>
              <Textarea name="content" rows={5} defaultValue={note?.content ?? ""} placeholder="Anotação..." maxLength={5000} />
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Categoria</FieldLabel>
              <Input name="category" list="note-categories" defaultValue={note?.category ?? ""} placeholder="Categoria" />
              <datalist id="note-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </label>
          </div>

          <details className="group rounded-lg border bg-muted/20 px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
              Mais opções
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden={true} />
            </summary>
            <div className="mt-4 border-t pt-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="favorite" defaultChecked={note?.favorite ?? false} /> Favorito
              </label>
            </div>
          </details>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit"><CheckCircle2 className="size-4" /> {mode === "create" ? "Criar nota" : "Salvar"}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function PersonalNotes({ notes, categories = [], pathname: _pathname }: { notes: Note[]; categories?: string[]; pathname?: string }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [archivedOnly, setArchivedOnly] = useState(false);
  const [dateFilter, setDateFilter] = useState("");

  useEffect(() => {
    if (!createOpen && !editingNote) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") { setCreateOpen(false); setEditingNote(null); } }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen, editingNote]);

  const knownCategories = useMemo(
    () => [...new Set([...categories, ...notes.map((n) => n.category).filter((value): value is string => Boolean(value))])].sort(),
    [categories, notes],
  );

  const filtered = notes.filter((note) => {
    if (note.archived !== archivedOnly) return false;
    if (favoritesOnly && !note.favorite) return false;
    if (categoryFilter && note.category !== categoryFilter) return false;
    if (dateFilter && todayKey(new Date(note.createdAt)) !== dateFilter) return false;
    const normalized = query.trim().toLowerCase();
    if (!normalized) return true;
    return `${note.title} ${note.content} ${note.category ?? ""}`.toLowerCase().includes(normalized);
  });

  const summary = {
    total: notes.filter((note) => !note.archived).length,
    favorites: notes.filter((note) => !note.archived && note.favorite).length,
    archived: notes.filter((note) => note.archived).length,
  };

  async function handleCreate(formData: FormData) { await createPersonalNoteAction(formData); setCreateOpen(false); }
  async function handleUpdate(formData: FormData) { if (!editingNote) return; await updatePersonalNoteAction(editingNote.id, formData); setEditingNote(null); }
  const anyFilter = Boolean(query || categoryFilter || favoritesOnly || archivedOnly || dateFilter);

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Notas pessoais</h1>
          <p className="mt-1 text-sm text-muted-foreground">Anotações rápidas, categorias, pesquisa, favoritos e arquivamento.</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">+ Nova nota</Button>
      </header>

      <section aria-label="Resumo das notas" className="grid grid-cols-3 gap-2">
        <SummaryItem label="Notas ativas" value={summary.total} />
        <SummaryItem label="Favoritas" value={summary.favorites} />
        <SummaryItem label="Arquivadas" value={summary.archived} />
      </section>

      <section className="rounded-xl border bg-card p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar notas" className="pl-9" aria-label="Pesquisar notas" name="q" />
          </div>
          <Input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} aria-label="Data de criação" className="h-9 w-full lg:w-44" />
        </div>

        <div className="mt-3 grid gap-2 border-t pt-3 sm:grid-cols-[1fr_1fr_auto]">
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por categoria">
            <option value="">Todas categorias</option>
            {knownCategories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <Button type="button" variant={favoritesOnly ? "default" : "ghost"} size="sm" onClick={() => setFavoritesOnly((value) => !value)} className="h-9">Favoritos</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setArchivedOnly((value) => !value)} className="h-9">{archivedOnly ? "Ativas" : "Arquivadas"}</Button>
          {anyFilter && <Button type="button" variant="ghost" size="sm" onClick={() => { setQuery(""); setCategoryFilter(""); setFavoritesOnly(false); setArchivedOnly(false); setDateFilter(""); }}>Limpar</Button>}
        </div>
      </section>

      <section className="space-y-1.5" aria-label="Minhas notas">
        {!filtered.length ? (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <Search className="mx-auto size-6 text-muted-foreground" aria-hidden={true} />
            <p className="mt-3 text-sm text-muted-foreground">Nenhuma nota encontrada.</p>
            {!notes.length && <Button type="button" size="sm" className="mt-3" onClick={() => setCreateOpen(true)}>Nova nota</Button>}
          </div>
        ) : (
          filtered.map((note) => <NoteCard key={note.id} note={note} onEdit={() => setEditingNote(note)} />)
        )}
      </section>

      {createOpen && <NoteFormModal categories={knownCategories} mode="create" onClose={() => setCreateOpen(false)} action={handleCreate} />}
      {editingNote && <NoteFormModal note={editingNote} categories={knownCategories} mode="edit" onClose={() => setEditingNote(null)} action={handleUpdate} />}
    </div>
  );
}