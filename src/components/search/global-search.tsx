"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Command, Loader2, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { SearchGroup, SearchResult } from "@/modules/search/service";

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => groups.flatMap((g) => g.results), [groups]);
  const groupOffsets = useMemo(() => {
    const offsets: number[] = [];
    let running = 0;
    for (const group of groups) {
      offsets.push(running);
      running += group.results.length;
    }
    return offsets;
  }, [groups]);

  const run = useCallback((value: string) => {
    const term = value.trim();
    if (term.length < 2) {
      setGroups([]);
      setError(null);
      return;
    }
    startTransition(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}&limit=8`, { cache: "no-store" });
        if (!response.ok) throw new Error("Falha na busca");
        const data = (await response.json()) as { groups: SearchGroup[] };
        setGroups(data.groups ?? []);
        setActive(0);
        setError(null);
      } catch {
        setError("Não foi possível buscar agora. Tente novamente.");
        setGroups([]);
      }
    });
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => run(query), 220);
    return () => window.clearTimeout(timer);
  }, [query, open, run]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  function go(result: SearchResult) {
    setOpen(false);
    router.push(result.href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    if (event.key === "Enter" && results[active]) { event.preventDefault(); go(results[active]); }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        size="sm"
        className="hidden h-8 w-56 justify-start gap-2 text-muted-foreground lg:flex"
        onClick={() => setOpen(true)}
        aria-label="Abrir pesquisa global"
        data-testid="global-search-trigger"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Buscar em todo o WorkHub...</span>
        <kbd className="rounded border bg-muted px-1 font-mono text-[10px]">⌘K</kbd>
      </Button>
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir pesquisa global">
        <Search className="size-4" />
      </Button>
      <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0" onKeyDown={onKeyDown} aria-describedby="search-description">
        <DialogTitle className="sr-only">Pesquisa global</DialogTitle>
        <DialogDescription id="search-description" className="sr-only">Busque registros em todo o WorkHub e navegue com as setas do teclado.</DialogDescription>
        <div className="flex items-center gap-2 border-b px-4 py-3">
          {pending ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : <Search className="size-4 text-muted-foreground" />}
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar projetos, tarefas, bugs, casos..."
            className="h-9 border-0 bg-transparent shadow-none outline-none"
            aria-label="Termo da pesquisa"
            data-testid="global-search-input"
          />
          <kbd className="rounded border bg-muted px-1 font-mono text-[10px]">ESC</kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2" role="listbox" aria-label="Resultados da busca">
          {error && <p className="p-4 text-sm text-destructive" role="alert">{error}</p>}
          {!error && query.trim().length < 2 && (
            <p className="p-4 text-sm text-muted-foreground">Digite ao menos 2 caracteres. Use ⌘/Ctrl + K para abrir de qualquer lugar.</p>
          )}
          {!error && query.trim().length >= 2 && !pending && results.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground" role="status">Nenhum resultado para “{query}”.</p>
          )}
          {groups.map((group, gIdx) => {
            return (
              <div key={group.category} className="mb-2">
                <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
                {group.results.map((result, rIdx) => {
                  const index = (groupOffsets[gIdx] ?? 0) + rIdx;
                  return (
                    <button
                      key={`${result.category}-${result.id}`}
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      data-testid="global-search-result"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => go(result)}
                      className={`flex w-full flex-col items-start gap-0.5 rounded-md px-2 py-2 text-left text-sm ${index === active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"}`}
                    >
                      <span className="font-medium">{result.title}</span>
                      {result.subtitle && <span className="line-clamp-1 text-xs text-muted-foreground">{result.subtitle}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t px-4 py-2 text-[11px] text-muted-foreground">
          <span><Command className="mr-1 inline size-3" />↑↓ navegar</span>
          <span>↵ abrir</span>
          <span className="ml-auto">Resultados limitados por categoria</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
