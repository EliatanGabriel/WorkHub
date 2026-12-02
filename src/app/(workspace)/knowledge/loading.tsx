import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function KnowledgeLoading() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="flex items-center gap-3 p-4"><Skeleton className="size-9 rounded-lg" /><div className="space-y-2"><Skeleton className="h-6 w-12" /><Skeleton className="h-3 w-24" /></div></CardContent></Card>)}</div>
      <Card><CardContent className="space-y-3 pt-4"><div className="flex gap-2"><Skeleton className="h-9 flex-1" /><Skeleton className="h-9 w-24" /><Skeleton className="h-9 w-24" /></div><Skeleton className="h-5 w-40" /></CardContent></Card>
      <div className="overflow-hidden rounded-lg border border-border/60">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full rounded-none border-b border-border/40" />)}</div>
    </div>
  );
}
