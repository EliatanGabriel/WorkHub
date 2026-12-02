import { Card, CardContent } from "@/components/ui/card";

function Pulse({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted/70 ${className ?? ""}`} />;
}

export default function GanttLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Carregando Cronograma">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Pulse className="h-7 w-56" />
          <Pulse className="h-4 w-80" />
        </div>
        <div className="flex gap-2">
          <Pulse className="h-8 w-28" />
          <Pulse className="h-8 w-28" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((item) => (
          <Card key={item} className="border-border/60">
            <CardContent className="space-y-2 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Pulse className="h-3 w-20" />
                <Pulse className="size-6 rounded-md" />
              </div>
              <Pulse className="h-6 w-10" />
              <Pulse className="h-2.5 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-border/60">
        <CardContent className="space-y-3 p-3">
          <div className="flex flex-wrap gap-2">
            <Pulse className="h-8 w-full sm:max-w-xs" />
            <Pulse className="h-8 w-36" />
            <Pulse className="h-8 w-28" />
            <Pulse className="h-8 w-24" />
            <Pulse className="h-8 w-32" />
          </div>
          <Pulse className="h-px w-full" />
          <div className="flex flex-wrap gap-2">
            <Pulse className="h-8 w-28" />
            <Pulse className="h-8 w-28" />
            <Pulse className="h-8 w-28" />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-border/60 p-2.5">
            <Pulse className="h-8 w-40" />
            <Pulse className="h-8 w-24" />
            <Pulse className="ml-auto h-8 w-64" />
          </div>
          <div className="space-y-0">
            <div className="flex h-14 items-center gap-3 border-b border-border/50 bg-muted/30 px-3">
              <Pulse className="size-4" />
              <Pulse className="h-3 w-36" />
            </div>
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex h-14 items-center gap-3 border-b border-border/35 px-3">
                <Pulse className="size-7 rounded-md" />
                <div className="flex-1 space-y-1.5">
                  <Pulse className="h-3 w-48" />
                  <Pulse className="h-2.5 w-32" />
                </div>
                <Pulse className="hidden h-4 flex-1 sm:block" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
