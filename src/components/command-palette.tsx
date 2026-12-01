"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Command } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: "📊" },
  { label: "Projetos", href: "/projects", icon: "📁" },
  { label: "Demandas", href: "/demands", icon: "📋" },
  { label: "QA e testes", href: "/qa", icon: "🧪" },
  { label: "Tarefas", href: "/tasks", icon: "✅" },
  { label: "Calendário", href: "/calendar", icon: "📅" },
  { label: "Base de conhecimento", href: "/knowledge", icon: "📚" },
  { label: "Caixa de entrada", href: "/inbox", icon: "📥" },
  { label: "Notificações", href: "/notifications", icon: "🔔" },
  { label: "Versões", href: "/releases", icon: "🚀" },
  { label: "Bugs", href: "/bugs", icon: "🐛" },
  { label: "Workflows", href: "/workflows", icon: "🔄" },
  { label: "Cronograma", href: "/gantt", icon: "📊" },
  { label: "Metas", href: "/goals", icon: "🎯" },
  { label: "Modelos", href: "/templates", icon: "📄" },
  { label: "Relatórios", href: "/reports", icon: "📈" },
  { label: "Atividades", href: "/activity", icon: "⚡" },
  { label: "Assistente", href: "/assistant", icon: "✨" },
  { label: "Configurações", href: "/settings", icon: "⚙️" },
  { label: "Registro de tempo", href: "/time", icon: "⏱️" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const filtered = query
    ? navItems.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()))
    : navItems;

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      setOpen((prev) => !prev);
    }
    if (e.key === "Escape") {
      setOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (open) {
      setQuery("");
    }
  }, [open]);

  if (!mounted || !open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-lg rounded-2xl border border-border/50 bg-popover shadow-2xl overflow-hidden animate-in fade-in-0 zoom-in-95">
        <div className="flex items-center gap-2 border-b border-border/50 px-4 py-3">
          <Search className="size-4 text-muted-foreground" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar página ou função..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-border/50 bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum resultado encontrado.</p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.href}
                onClick={() => {
                  router.push(item.href);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <span className="text-base">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))
          )}
        </div>
        <div className="border-t border-border/50 px-4 py-2 text-xs text-muted-foreground flex items-center gap-2">
          <Command className="size-3" />
          <span>K para abrir/fechar</span>
        </div>
      </div>
    </div>
  );
}
