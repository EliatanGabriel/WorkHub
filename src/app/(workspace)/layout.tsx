import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { getSettings } from "@/modules/settings/service";
import { countUnread } from "@/modules/notifications/service";
import { getDictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  let settings = { profile: { name: "WorkHub" }, preferences: { locale: "pt-BR" } };
  let unreadNotifications = 0;
  try {
    const [s, n] = await Promise.all([getSettings(), countUnread()]);
    settings = s;
    unreadNotifications = n;
  } catch {
    // Database may not be ready; use defaults
  }
  const profileName = (settings as { profile?: { name?: string } } | undefined)?.profile?.name ?? "WorkHub";
  const locale = (settings as { preferences?: { locale?: string } } | undefined)?.preferences?.locale ?? "pt-BR";
  const t = getDictionary(locale);
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        {t.common.skipToContent}
      </a>
      <AppSidebar locale={locale} />
      <SidebarInset>
        <AppHeader profileName={profileName} unreadNotifications={unreadNotifications} locale={locale} />
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-auto bg-background pb-16 md:pb-0">
          <div className="mx-auto max-w-[1600px] p-4 md:p-6 lg:p-8">{children}</div>
        </main>
      </SidebarInset>
      <MobileBottomNav locale={locale} />
    </SidebarProvider>
  );
}
