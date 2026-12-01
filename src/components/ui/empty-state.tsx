import { cn } from "@/lib/utils";
import { Inbox, Search, FileX, FolderOpen, Calendar, Users, type LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = {
  inbox: Inbox,
  search: Search,
  empty: FileX,
  folder: FolderOpen,
  calendar: Calendar,
  users: Users,
};

interface EmptyStateProps {
  icon?: keyof typeof icons;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon = "empty", title, description, action, className }: EmptyStateProps) {
  const Icon = icons[icon] || FileX;

  return (
    <div className={cn("flex flex-col items-center justify-center py-16 px-4 text-center", className)}>
      <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground/60">
        <Icon className="size-8" />
      </div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
