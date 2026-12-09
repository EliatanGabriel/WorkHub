"use client";

import * as React from "react";

type Theme = string;
type SystemTheme = "light" | "dark";

export type ThemeProviderProps = React.PropsWithChildren<{
  attribute?: string;
  defaultTheme?: string;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
  forcedTheme?: string;
  storageKey?: string;
  themes?: string[];
  enableColorScheme?: boolean;
}>;

export type ThemeContextValue = {
  theme: string;
  setTheme: React.Dispatch<React.SetStateAction<string>>;
  resolvedTheme?: string;
  systemTheme?: SystemTheme;
  forcedTheme?: string;
  themes: string[];
};

const ThemeContext = React.createContext<ThemeContextValue | undefined>(undefined);

function readStoredTheme(storageKey: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  try {
    return window.localStorage.getItem(storageKey) || fallback;
  } catch {
    return fallback;
  }
}

function getSystemTheme(): SystemTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function removeTransitions() {
  const style = document.createElement("style");
  style.appendChild(document.createTextNode("*,*::before,*::after{-webkit-transition:none!important;-moz-transition:none!important;-o-transition:none!important;-ms-transition:none!important;transition:none!important}"));
  document.head.appendChild(style);
  return () => {
    window.getComputedStyle(document.body);
    window.setTimeout(() => { style.remove(); }, 1);
  };
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  enableSystem = true,
  disableTransitionOnChange = false,
  forcedTheme,
  storageKey = "theme",
  themes = ["light", "dark"],
  enableColorScheme = true,
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(() => readStoredTheme(storageKey, defaultTheme));
  const [systemTheme, setSystemTheme] = React.useState<SystemTheme>(() => getSystemTheme());

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemTheme(media.matches ? "dark" : "light");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const resolvedTheme = forcedTheme ?? (theme === "system" && enableSystem ? systemTheme : theme === "system" ? "light" : theme);

  React.useEffect(() => {
    const root = document.documentElement;
    const cleanupTransitions = disableTransitionOnChange ? removeTransitions() : undefined;
    root.classList.remove("light", "dark", ...themes);
    if (resolvedTheme) root.classList.add(resolvedTheme);
    if (enableColorScheme && (resolvedTheme === "light" || resolvedTheme === "dark")) root.style.colorScheme = resolvedTheme;
    try { window.localStorage.setItem(storageKey, theme); } catch { /* ignore storage failures */ }
    return cleanupTransitions;
  }, [disableTransitionOnChange, enableColorScheme, resolvedTheme, storageKey, theme, themes]);

  const setTheme = React.useCallback<React.Dispatch<React.SetStateAction<string>>>((value) => { setThemeState(value); }, []);

  const value = React.useMemo<ThemeContextValue>(() => ({
    theme,
    setTheme,
    resolvedTheme,
    systemTheme,
    forcedTheme,
    themes: enableSystem ? [...themes, "system"] : themes,
  }), [enableSystem, forcedTheme, resolvedTheme, setTheme, systemTheme, theme, themes]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return React.useContext(ThemeContext) ?? { theme: "system", setTheme: () => {}, resolvedTheme: "system", themes: ["light", "dark", "system"] };
}
