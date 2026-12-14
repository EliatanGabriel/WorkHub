"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Plus } from "lucide-react";
import { GlobalSearch } from "@/components/search/global-search";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getDictionary } from "@/lib/i18n";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";

function initialsFor(name?: string) {
  const normalized = (name ?? "").trim() || "WorkHub";
  const parts = normalized.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : normalized.slice(0, 2)).toUpperCase();
}

export function AppHeader({ profileName, unreadNotifications = 0, locale }: { profileName?: string; unreadNotifications?: number; locale?: string }) {
  const pathname = usePathname();
  const t = getDictionary(locale);
  const crumbs = buildBreadcrumbs(pathname);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border/40 bg-background/80 backdrop-blur-md px-4 sticky top-0 z-10">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <Breadcrumb className="hidden sm:block">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/dashboard">WorkHub</BreadcrumbLink>
          </BreadcrumbItem>
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            return (
              <span key={crumb.href} className="contents">
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink href={crumb.href}>{crumb.label}</BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </span>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex items-center gap-2">
        <GlobalSearch />
        <kbd className="hidden md:inline-flex items-center gap-1 rounded-md border border-border/50 bg-muted/50 px-2 py-1 text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
        <Button variant="outline" size="sm" render={<Link href="/inbox" />} aria-label={t.common.createItem}>
          <Plus className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">{t.common.create}</span>
        </Button>
        <Button variant="ghost" size="icon" className="relative" render={<Link href="/notifications" />} aria-label={`${t.common.openNotifications}${unreadNotifications ? `, ${unreadNotifications}` : ""}`} data-testid="notifications-trigger">
          <Bell className="size-4" aria-hidden="true" />
          {unreadNotifications > 0 && <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
        </Button>
        <Avatar size="sm">
          <AvatarFallback>{initialsFor(profileName)}</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
