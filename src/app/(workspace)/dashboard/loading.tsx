import { Card, CardContent, CardHeader } from "@/components/ui/card";

function Pulse({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted/70 ${className ?? ""}`} />;
}

export default function DashboardLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Carregando dashboard">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Pulse className="h-7 w-36" />
          <Pulse className="h-4 w-64" />
        </div>
        <div className="flex gap-2">
          <Pulse className="h-9 w-40" />
          <Pulse className="h-9 w-28" />
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <Pulse className="h-3 w-44" />
            <Pulse className="h-7 w-52" />
            <Pulse className="h-4 w-80 max-w-full" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[420px]">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5">
                <Pulse className="h-3 w-16" />
                <Pulse className="mt-2 h-6 w-10" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((group) => (
          <Card key={group}>
            <CardHeader>
              <Pulse className="h-4 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-between gap-4">
                  <Pulse className="h-4 w-28" />
                  <Pulse className="h-5 w-10" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        {[0, 1].map((chart) => (
          <Card key={chart} className={chart === 0 ? "xl:col-span-3" : "xl:col-span-2"}>
            <CardHeader>
              <Pulse className="h-4 w-36" />
            </CardHeader>
            <CardContent>
              <div className="flex h-[220px] items-end gap-2 px-2 pb-4">
                {[42, 68, 54, 82, 60, 74, 48, 88, 64, 56, 78, 70].map((height, index) => (
                  <div key={index} className="flex-1 animate-pulse rounded-t-md bg-muted/60" style={{ height: `${height}%` }} />
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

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
