"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ListTodo, CheckSquare, CalendarDays, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n";

const MOBILE_NAV_ITEMS = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "demands", href: "/demands", icon: ListTodo },
  { key: "tasks", href: "/tasks", icon: CheckSquare },
  { key: "calendar", href: "/calendar", icon: CalendarDays },
  { key: "settings", href: "/settings", icon: Settings },
] as const;

export function MobileBottomNav({ locale }: { locale?: string }) {
  const pathname = usePathname();
  const t = getDictionary(locale);

  return (
    <nav aria-label={t.nav.dashboard} className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border/50 bg-background/95 backdrop-blur-md px-2 py-1 md:hidden safe-area-bottom">
      {MOBILE_NAV_ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const label = t.nav[item.key] ?? item.key;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[10px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className={cn("size-5", active && "text-primary")} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
