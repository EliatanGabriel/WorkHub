import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function TemplatesLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2"><Skeleton className="h-8 w-32" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <Card><CardContent className="space-y-4 pt-4"><Skeleton className="h-5 w-28" /><div className="grid gap-3 md:grid-cols-3"><Skeleton className="h-9" /><Skeleton className="h-9" /><Skeleton className="h-9" /></div><Skeleton className="h-[180px] w-full" /></CardContent></Card>
      <Card><CardContent className="space-y-3 pt-4"><div className="flex gap-2"><Skeleton className="h-9 w-48" /><Skeleton className="h-9 w-32" /></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({length:3}).map((_,i)=><Skeleton key={i} className="h-40 w-full" />)}</div></CardContent></Card>
    </div>
  );
}
