"use client";

import { useState, useEffect } from "react";
import { X, Lightbulb, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TutorialStep {
  title: string;
  description: string;
}

interface TutorialHintProps {
  id: string;
  title: string;
  steps: TutorialStep[];
  className?: string;
}

export function TutorialHint({ id, title, steps, className }: TutorialHintProps) {
  const storageKey = `tutorial-dismissed-${id}`;
  const [dismissed, setDismissed] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const wasDismissed = localStorage.getItem(storageKey);
    setDismissed(!!wasDismissed);
  }, [storageKey]);

  if (dismissed) return null;

  const step = steps[currentStep];
  const isLast = currentStep === steps.length - 1;

  function dismiss() {
    localStorage.setItem(storageKey, "1");
    setDismissed(true);
  }

  return (
    <div
      className={cn(
        "relative rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 p-4 shadow-sm",
        className
      )}
    >
      <button
        onClick={dismiss}
        className="absolute right-3 top-3 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        aria-label="Fechar tutorial"
      >
        <X className="size-4" />
      </button>

      <div className="flex items-start gap-3 pr-6">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Lightbulb className="size-5" />
        </div>
        <div className="flex-1 space-y-2">
          <h3 className="font-semibold text-sm">{title}</h3>
          <div className="space-y-1">
            <p className="text-sm font-medium">{step.title}</p>
            <p className="text-xs text-muted-foreground leading-relaxed">{step.description}</p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex gap-1">
              {steps.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "size-1.5 rounded-full transition-colors",
                    i === currentStep ? "bg-primary" : "bg-muted-foreground/30"
                  )}
                />
              ))}
            </div>
            <div className="flex gap-2">
              {currentStep > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setCurrentStep((s) => s - 1)}
                >
                  Anterior
                </Button>
              )}
              {isLast ? (
                <Button size="sm" className="h-7 text-xs" onClick={dismiss}>
                  Entendi
                </Button>
              ) : (
                <Button size="sm" className="h-7 text-xs" onClick={() => setCurrentStep((s) => s + 1)}>
                  Próximo
                  <ChevronRight className="size-3" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
