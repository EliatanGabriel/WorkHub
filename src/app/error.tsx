"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function GlobalError({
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
          <p className="font-medium">This page couldn&apos;t load</p>
          <p className="text-sm text-muted-foreground">
            A server error occurred. Reload to try again.
          </p>
        </div>
        <Button size="sm" onClick={() => (retry ?? reset)?.()}>
          <RotateCcw className="size-3.5" />
          Reload
        </Button>
      </CardContent>
    </Card>
  );
}
