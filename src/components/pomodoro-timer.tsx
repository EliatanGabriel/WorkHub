"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Play, Pause, RotateCcw, X, Timer, Coffee, Brain, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Phase = "work" | "shortBreak" | "longBreak";

const DEFAULTS = { work: 25 * 60, shortBreak: 5 * 60, longBreak: 15 * 60 };

const PHASE_LABELS: Record<Phase, string> = { work: "Foco", shortBreak: "Pausa curta", longBreak: "Pausa longa" };
const PHASE_COLORS: Record<Phase, string> = { work: "text-primary", shortBreak: "text-emerald-500", longBreak: "text-blue-500" };
const PHASE_BG: Record<Phase, string> = { work: "bg-primary/10", shortBreak: "bg-emerald-500/10", longBreak: "bg-blue-500/10" };
const PHASE_ICONS: Record<Phase, string> = { work: "🧠", shortBreak: "☕", longBreak: "☕" };

export function PomodoroTimer() {
  const [phase, setPhase] = useState<Phase>("work");
  const [timeLeft, setTimeLeft] = useState(DEFAULTS.work);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [settings, setSettings] = useState({ ...DEFAULTS });
  const [showSettings, setShowSettings] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const total = settings[phase];
  const progress = ((total - timeLeft) / total) * 100;

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const playSound = useCallback(() => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.value = 0.3;
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {}
  }, []);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setRunning(false);
            playSound();
            if (phase === "work") {
              const newCompleted = completed + 1;
              setCompleted(newCompleted);
              if (newCompleted % 4 === 0) {
                setPhase("longBreak");
                setTimeLeft(settings.longBreak);
              } else {
                setPhase("shortBreak");
                setTimeLeft(settings.shortBreak);
              }
            } else {
              setPhase("work");
              setTimeLeft(settings.work);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, phase, completed, settings, playSound]);

  function handleStart() {
    if (timeLeft === 0) setTimeLeft(total);
    setRunning(true);
    setFullscreen(true);
  }

  function handlePause() {
    setRunning(false);
  }

  function handleReset() {
    setRunning(false);
    setTimeLeft(total);
  }

  function handleSkip() {
    setRunning(false);
    if (phase === "work") {
      const newCompleted = completed + 1;
      setCompleted(newCompleted);
      if (newCompleted % 4 === 0) { setPhase("longBreak"); setTimeLeft(settings.longBreak); }
      else { setPhase("shortBreak"); setTimeLeft(settings.shortBreak); }
    } else {
      setPhase("work");
      setTimeLeft(settings.work);
    }
  }

  // Fullscreen countdown
  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background/95 backdrop-blur-xl">
        <button
          onClick={() => { setFullscreen(false); setRunning(false); }}
          className="absolute top-6 right-6 rounded-full p-2 text-muted-foreground hover:bg-muted transition-colors"
        >
          <X className="size-6" />
        </button>

        <div className="text-center space-y-8">
          <div className={`inline-flex size-20 items-center justify-center rounded-3xl ${PHASE_BG[phase]} ${PHASE_COLORS[phase]}`}>
            <span className="text-4xl">{PHASE_ICONS[phase]}</span>
          </div>

          <div>
            <p className="text-lg font-medium text-muted-foreground">{PHASE_LABELS[phase]}</p>
            <p className={`text-8xl font-bold tabular-nums tracking-tight ${PHASE_COLORS[phase]}`}>
              {formatTime(timeLeft)}
            </p>
          </div>

          {/* Progress bar */}
          <div className="mx-auto w-64 h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ease-linear ${phase === "work" ? "bg-primary" : phase === "shortBreak" ? "bg-emerald-500" : "bg-blue-500"}`}
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-center gap-4">
            {running ? (
              <Button size="lg" variant="outline" className="rounded-xl px-8" onClick={handlePause}>
                <Pause className="size-5" /> Pausar
              </Button>
            ) : (
              <Button size="lg" className="rounded-xl px-8" onClick={() => setRunning(true)}>
                <Play className="size-5" /> Continuar
              </Button>
            )}
            <Button size="lg" variant="ghost" className="rounded-xl" onClick={handleReset}>
              <RotateCcw className="size-5" />
            </Button>
            <Button size="lg" variant="ghost" className="rounded-xl" onClick={handleSkip}>
              Pular
            </Button>
          </div>

          <p className="text-sm text-muted-foreground">
            {completed} pomodoro{completed !== 1 ? "s" : ""} concluído{completed !== 1 ? "s" : ""}
          </p>
        </div>
      </div>
    );
  }

  // Compact view
  return (
    <div className="rounded-2xl border border-border/50 bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Timer className="size-5 text-primary" />
          <h3 className="font-semibold">Pomodoro</h3>
        </div>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition-colors"
        >
          <Settings2 className="size-4" />
        </button>
      </div>

      {showSettings && (
        <div className="mb-4 grid grid-cols-3 gap-2 text-xs">
          <div>
            <label className="text-muted-foreground">Foco (min)</label>
            <Input
              type="number"
              value={settings.work / 60}
              onChange={(e) => setSettings((s) => ({ ...s, work: Number(e.target.value) * 60 }))}
              className="h-8 mt-1"
              min={1}
            />
          </div>
          <div>
            <label className="text-muted-foreground">Pausa (min)</label>
            <Input
              type="number"
              value={settings.shortBreak / 60}
              onChange={(e) => setSettings((s) => ({ ...s, shortBreak: Number(e.target.value) * 60 }))}
              className="h-8 mt-1"
              min={1}
            />
          </div>
          <div>
            <label className="text-muted-foreground">Pausa longa</label>
            <Input
              type="number"
              value={settings.longBreak / 60}
              onChange={(e) => setSettings((s) => ({ ...s, longBreak: Number(e.target.value) * 60 }))}
              className="h-8 mt-1"
              min={1}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-4">
        <div className={`inline-flex size-16 items-center justify-center rounded-2xl ${PHASE_BG[phase]} ${PHASE_COLORS[phase]}`}>
          <span className="text-3xl">{PHASE_ICONS[phase]}</span>
        </div>

        <div className="text-center">
          <p className="text-sm font-medium text-muted-foreground">{PHASE_LABELS[phase]}</p>
          <p className={`text-5xl font-bold tabular-nums tracking-tight ${PHASE_COLORS[phase]}`}>
            {formatTime(timeLeft)}
          </p>
        </div>

        <div className="mx-auto w-full max-w-[200px] h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-1000 ease-linear ${phase === "work" ? "bg-primary" : phase === "shortBreak" ? "bg-emerald-500" : "bg-blue-500"}`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center gap-2">
          {!running ? (
            <Button onClick={handleStart} className="rounded-xl px-6">
              <Play className="size-4" /> Iniciar
            </Button>
          ) : (
            <Button onClick={handlePause} variant="outline" className="rounded-xl px-6">
              <Pause className="size-4" /> Pausar
            </Button>
          )}
          <Button variant="ghost" size="icon" className="rounded-xl" onClick={handleReset}>
            <RotateCcw className="size-4" />
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {completed} pomodoro{completed !== 1 ? "s" : ""} concluído{completed !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}
