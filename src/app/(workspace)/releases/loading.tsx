import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReleasesLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Card key={i}><CardContent className="flex items-center gap-3 p-4"><Skeleton className="size-9 rounded-lg" /><div className="space-y-2"><Skeleton className="h-6 w-10" /><Skeleton className="h-3 w-16" /></div></CardContent></Card>)}</div>
      <Card><CardContent className="space-y-4 pt-4"><Skeleton className="h-5 w-28" /><div className="grid gap-3 md:grid-cols-2"><Skeleton className="h-9" /><Skeleton className="h-9" /></div><div className="grid gap-3 md:grid-cols-2"><Skeleton className="h-9" /><Skeleton className="h-9" /></div></CardContent></Card>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 4 }).map((_, i) => <Card key={i}><CardContent className="space-y-3 p-4"><Skeleton className="h-5 w-32" /><Skeleton className="h-3 w-24" /><Skeleton className="h-1.5 w-full" /></CardContent></Card>)}</div>
    </div>
  );
}
