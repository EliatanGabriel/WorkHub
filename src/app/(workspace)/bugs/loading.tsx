import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function BugsLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2"><Skeleton className="h-8 w-24" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <Card key={i}><CardContent className="flex items-center gap-3 p-4"><Skeleton className="size-9 rounded-lg" /><div className="space-y-2"><Skeleton className="h-6 w-10" /><Skeleton className="h-3 w-16" /></div></CardContent></Card>)}</div>
      <Card><CardContent className="space-y-3 pt-4"><div className="flex gap-2"><Skeleton className="h-9 flex-1" /><Skeleton className="h-9 w-28" /><Skeleton className="h-9 w-28" /></div></CardContent></Card>
      <Card><CardContent className="space-y-3 pt-4"><Skeleton className="h-5 w-24" />{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}</CardContent></Card>
    </div>
  );
}
