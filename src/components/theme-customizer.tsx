"use client";

import { useState, useEffect, useCallback } from "react";
import { Palette, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PRESET_THEMES = [
  { name: "Indigo", primary: "oklch(0.5 0.2 264)", accent: "oklch(0.94 0.03 264)" },
  { name: "Emerald", primary: "oklch(0.55 0.18 160)", accent: "oklch(0.94 0.03 160)" },
  { name: "Rose", primary: "oklch(0.55 0.22 10)", accent: "oklch(0.94 0.04 10)" },
  { name: "Amber", primary: "oklch(0.6 0.18 70)", accent: "oklch(0.94 0.04 70)" },
  { name: "Cyan", primary: "oklch(0.55 0.18 200)", accent: "oklch(0.94 0.03 200)" },
  { name: "Violet", primary: "oklch(0.5 0.22 290)", accent: "oklch(0.94 0.04 290)" },
];

const STORAGE_KEY = "workhub-custom-theme";

export type CustomTheme = {
  primary: string;
  accent: string;
  name: string;
};

export function getStoredTheme(): CustomTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return null;
}

export function applyTheme(theme: CustomTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--primary", theme.primary);
  root.style.setProperty("--accent", theme.accent);
  root.style.setProperty("--ring", theme.primary);
  root.style.setProperty("--sidebar-primary", theme.primary);
  root.style.setProperty("--sidebar-accent", theme.accent);
  root.style.setProperty("--sidebar-ring", theme.primary);
}

export function ThemeCustomizer() {
  const [selected, setSelected] = useState<string>("Indigo");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = getStoredTheme();
    if (stored) {
      setSelected(stored.name);
      applyTheme(stored);
    }
  }, []);

  const handleSelect = useCallback((theme: CustomTheme) => {
    setSelected(theme.name);
    applyTheme(theme);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  }, []);

  if (!mounted) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Palette className="size-4 text-muted-foreground" />
        <span className="text-sm font-medium">Tema personalizado</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {PRESET_THEMES.map((theme) => (
          <button
            key={theme.name}
            onClick={() => handleSelect(theme)}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-xl border p-2 transition-all hover:scale-105",
              selected === theme.name
                ? "border-primary ring-2 ring-primary/20"
                : "border-border/50 hover:border-primary/30"
            )}
          >
            <div
              className="size-6 rounded-full shadow-sm"
              style={{ backgroundColor: theme.primary }}
            />
            <span className="text-[10px] font-medium">{theme.name}</span>
            {selected === theme.name && (
              <Check className="size-3 text-primary" />
            )}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        A cor selecionada é aplicada instantaneamente e salva no navegador.
      </p>
    </div>
  );
}
