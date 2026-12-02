"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-background font-sans antialiased">
        <div className="flex min-h-screen items-center justify-center p-4">
          <div className="flex max-w-md flex-col items-center gap-3 rounded-lg border border-border bg-card p-8 text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="font-medium">This page couldn&apos;t load</p>
              <p className="text-sm text-muted-foreground">
                A server error occurred. Reload to try again.
              </p>
              {error instanceof Error && error.message ? (
                <p className="text-xs text-muted-foreground/70">{error.message}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <RotateCcw className="size-3.5" />
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
