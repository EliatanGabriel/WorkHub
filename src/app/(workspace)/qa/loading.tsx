import { Card, CardContent, CardHeader } from "@/components/ui/card";

function Pulse({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted/70 ${className ?? ""}`} />;
}

export default function QaLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Carregando Central de QA">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Pulse className="h-7 w-44" />
          <Pulse className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Pulse className="h-9 w-24" />
          <Pulse className="h-9 w-24" />
          <Pulse className="h-9 w-32" />
        </div>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <Pulse className="h-4 w-32" />
            <Pulse className="h-7 w-32" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-1.5">
                <Pulse className="h-3 w-20" />
                <Pulse className="h-9 w-full" />
              </div>
            ))}
          </div>
          <div className="flex justify-end border-t border-border/60 pt-3">
            <Pulse className="h-7 w-28" />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
          <Card key={item} size="sm">
            <CardContent className="space-y-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <Pulse className="h-3 w-16" />
                <Pulse className="size-6 rounded-md" />
              </div>
              <Pulse className="h-6 w-10" />
              <Pulse className="h-2.5 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <Pulse className="h-4 w-40" />
        </CardHeader>
        <CardContent>
          <div className="grid items-center gap-5 md:grid-cols-[auto_1fr]">
            <Pulse className="mx-auto size-28 rounded-full" />
            <div className="space-y-4">
              <Pulse className="h-2.5 w-full rounded-full" />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-2.5">
                    <Pulse className="h-2.5 w-16" />
                    <Pulse className="h-5 w-8" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((panel) => (
          <Card key={panel}>
            <CardHeader>
              <Pulse className="h-4 w-40" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex items-center gap-3">
                  <Pulse className="size-8 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Pulse className="h-3.5 w-3/4" />
                    <Pulse className="h-3 w-24" />
                    <Pulse className="h-1.5 w-full rounded-full" />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
