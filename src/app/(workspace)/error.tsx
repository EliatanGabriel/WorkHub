"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function WorkspaceError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <div className="space-y-1">
          <p className="font-medium">Não foi possível carregar a página</p>
          <p className="text-sm text-muted-foreground">
            Ocorreu um erro ao buscar os dados. Tente novamente.
          </p>
        </div>
        <Button size="sm" onClick={() => (retry ?? reset)?.()}>
          <RotateCcw className="size-3.5" />
          Tentar novamente
        </Button>
      </CardContent>
    </Card>
  );
}
