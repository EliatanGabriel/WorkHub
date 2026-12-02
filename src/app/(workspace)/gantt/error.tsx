"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GanttError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card className="border-border/60">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <div className="space-y-1">
          <p className="font-medium">Não foi possível carregar o Cronograma</p>
          <p className="text-sm text-muted-foreground">
            Ocorreu um erro ao buscar projetos, atividades e dependências. Tente novamente.
          </p>
        </div>
        <Button size="sm" onClick={() => retry()}>
          <RotateCcw className="size-3.5" />
          Tentar novamente
        </Button>
      </CardContent>
    </Card>
  );
}
