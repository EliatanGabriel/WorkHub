import { Card, CardContent } from "@/components/ui/card";

function Pulse({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted/70 ${className ?? ""}`} />;
}

export default function WorkflowsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando Workflows">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Pulse className="h-7 w-40" />
          <Pulse className="h-4 w-72" />
        </div>
        <Pulse className="h-8 w-28" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Card key={item} className="border-border/60">
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <Pulse className="h-3 w-20" />
                <Pulse className="size-4 rounded" />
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
            <Pulse className="h-8 w-20" />
            <Pulse className="h-8 w-20" />
            <Pulse className="h-8 w-24" />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
            <Pulse className="h-8 w-32" />
            <Pulse className="h-8 w-24" />
            <Pulse className="h-8 w-24" />
          </div>
        </CardContent>
      </Card>

      {[0, 1].map((group) => (
        <div key={group} className="space-y-2">
          <div className="flex items-center gap-2">
            <Pulse className="h-4 w-32" />
            <Pulse className="h-5 w-20 rounded-full" />
          </div>
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2].map((card) => (
              <div key={card} className="w-52 shrink-0 space-y-3 rounded-xl border border-border/60 p-3">
                <Pulse className="h-5 w-8 rounded-full" />
                <Pulse className="h-4 w-32" />
                <Pulse className="h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
