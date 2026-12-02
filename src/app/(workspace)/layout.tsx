import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { getSettings } from "@/modules/settings/service";
import { countUnread } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  let settings = { profile: { name: "WorkHub" } };
  let unreadNotifications = 0;
  try {
    const [s, n] = await Promise.all([getSettings(), countUnread()]);
    settings = s;
    unreadNotifications = n;
  } catch {
    // Database may not be ready; use defaults
  }
  const profileName = (settings as { profile?: { name?: string } } | undefined)?.profile?.name ?? "WorkHub";
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader profileName={profileName} unreadNotifications={unreadNotifications} />
        <div className="flex-1 overflow-auto bg-background pb-16 md:pb-0">
          <div className="mx-auto max-w-[1600px] p-4 md:p-6 lg:p-8">{children}</div>
        </div>
      </SidebarInset>
      <MobileBottomNav />
    </SidebarProvider>
  );
}
