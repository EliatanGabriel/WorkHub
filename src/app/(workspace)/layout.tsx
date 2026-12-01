import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { CommandPalette } from "@/components/command-palette";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";
import { getSettings } from "@/modules/settings/service";
import { countUnread } from "@/modules/notifications/service";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const [settings, unreadNotifications] = await Promise.all([getSettings(), countUnread()]);
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader profileName={settings.profile.name} unreadNotifications={unreadNotifications} />
        <div className="flex-1 overflow-auto bg-background">
          <div className="mx-auto max-w-[1600px] p-4 md:p-6 lg:p-8">{children}</div>
        </div>
      </SidebarInset>
      <CommandPalette />
      <KeyboardShortcuts />
    </SidebarProvider>
  );
}
