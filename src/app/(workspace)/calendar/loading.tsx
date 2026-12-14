import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando calendário">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-7 w-44" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-28" />
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border">
        <div className="grid grid-cols-7 border-b">
          {[0, 1, 2, 3, 4, 5, 6].map((day) => (
            <div key={day} className="border-r p-3 last:border-r-0">
              <Skeleton className="h-3 w-8 mx-auto" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34].map((cell) => (
            <div key={cell} className="min-h-20 border-r border-b p-1.5">
              <Skeleton className="h-3 w-5" />
              {cell % 5 === 0 ? <Skeleton className="mt-2 h-4 w-full rounded" /> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
