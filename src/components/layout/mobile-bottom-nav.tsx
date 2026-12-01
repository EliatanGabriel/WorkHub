"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ListTodo, CheckSquare, CalendarDays, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const mobileNavItems = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Demandas", href: "/demands", icon: ListTodo },
  { title: "Tarefas", href: "/tasks", icon: CheckSquare },
  { title: "Calendário", href: "/calendar", icon: CalendarDays },
  { title: "Config", href: "/settings", icon: Settings },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border/50 bg-background/95 backdrop-blur-md px-2 py-1 md:hidden safe-area-bottom">
      {mobileNavItems.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[10px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className={cn("size-5", active && "text-primary")} />
            <span>{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
