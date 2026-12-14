"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bug, CheckSquare, FolderKanban, LayoutDashboard, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n";
import { useSidebar } from "@/components/ui/sidebar";

const MOBILE_NAV_ITEMS = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "projects", href: "/projects", icon: FolderKanban },
  { key: "bugs", href: "/bugs", icon: Bug },
  { key: "tasks", href: "/tasks", icon: CheckSquare },
] as const;

export function MobileBottomNav({ locale }: { locale?: string }) {
  const pathname = usePathname();
  const t = getDictionary(locale);
  const { toggleSidebar } = useSidebar();

  const matchesItem = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const moreActive = !MOBILE_NAV_ITEMS.some((item) => matchesItem(item.href));

  return (
    <nav aria-label="Navegação principal" className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border/50 bg-background/95 backdrop-blur-md px-2 py-1 md:hidden safe-area-bottom">
      {MOBILE_NAV_ITEMS.map((item) => {
        const active = matchesItem(item.href);
        const label = t.nav[item.key] ?? item.key;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-14 flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[10px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className={cn("size-5", active && "text-primary")} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => toggleSidebar()}
        aria-label="Abrir menu completo"
        aria-current={moreActive ? "page" : undefined}
        className={cn(
          "flex min-w-14 flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[10px] font-medium transition-colors",
          moreActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Menu className="size-5" aria-hidden="true" />
        <span>Mais</span>
      </button>
    </nav>
  );
}
