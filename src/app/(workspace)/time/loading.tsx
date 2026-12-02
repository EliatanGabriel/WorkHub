import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function TimeLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}><CardContent className="flex items-center gap-3 p-4"><Skeleton className="size-9 rounded-lg" /><div className="space-y-2"><Skeleton className="h-6 w-16" /><Skeleton className="h-3 w-24" /></div></CardContent></Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardContent className="space-y-3 p-4"><Skeleton className="h-5 w-28" /><div className="grid gap-3 sm:grid-cols-2"><Skeleton className="h-9" /><Skeleton className="h-9" /></div><Skeleton className="h-9" /><Skeleton className="h-10" /></CardContent></Card>
        <Card><CardContent className="space-y-3 p-4"><Skeleton className="h-5 w-28" /><Skeleton className="mx-auto h-12 w-40" /><Skeleton className="mx-auto h-1.5 w-48" /><Skeleton className="mx-auto h-9 w-32" /></CardContent></Card>
      </div>
      <Card><CardContent className="space-y-4 p-4"><Skeleton className="h-5 w-40" /><div className="grid gap-3 sm:grid-cols-3"><Skeleton className="h-9" /><Skeleton className="h-9" /><Skeleton className="h-9" /></div><div className="grid gap-3 sm:grid-cols-3"><Skeleton className="h-9" /><Skeleton className="h-9" /><Skeleton className="h-9" /></div></CardContent></Card>
      <Card><CardContent className="space-y-3 p-4"><Skeleton className="h-5 w-40" />{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</CardContent></Card>
    </div>
  );
}
