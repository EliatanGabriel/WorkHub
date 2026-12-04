"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Play, Pause, RotateCcw, X, Timer, Coffee, Brain, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fmtClock } from "@/components/time/format";

type Phase = "work" | "shortBreak" | "longBreak";

type PomodoroSettings = {
  work: number; // seconds
  shortBreak: number;
  longBreak: number;
  cyclesBeforeLongBreak: number;
};

const DEFAULTS: PomodoroSettings = { work: 25 * 60, shortBreak: 5 * 60, longBreak: 15 * 60, cyclesBeforeLongBreak: 4 };

const STORAGE_KEY = "workhub.pomodoro.v1";

const PHASE_LABELS: Record<Phase, string> = { work: "Foco", shortBreak: "Pausa curta", longBreak: "Pausa longa" };
const PHASE_COLORS: Record<Phase, string> = { work: "text-primary", shortBreak: "text-emerald-500", longBreak: "text-blue-500" };
const PHASE_BG: Record<Phase, string> = { work: "bg-primary/10", shortBreak: "bg-emerald-500/10", longBreak: "bg-blue-500/10" };
const PHASE_BAR: Record<Phase, string> = { work: "bg-primary", shortBreak: "bg-emerald-500", longBreak: "bg-blue-500" };
const PHASE_ICONS: Record<Phase, React.ElementType> = { work: Brain, shortBreak: Coffee, longBreak: Coffee };

type Persisted = {
  phase: Phase;
  timeLeft: number;
  running: boolean;
  completed: number;
  settings: PomodoroSettings;
  savedAt: number;
};

function readPersisted(): Persisted | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Persisted;
    if (!p || typeof p.timeLeft !== "number") return null;
    return p;
  } catch { return null; }
}

function writePersisted(p: Persisted) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch {}
}

export type PomodoroTimerProps = {
  initialCompleted?: number;
  projects?: Array<{ id: string; name: string }>;
  tasks?: Array<{ id: string; title: string }>;
  logAction?: (input: { minutes: number; projectId?: string; taskId?: string; description?: string }) => Promise<{ ok: boolean }>;
};

export function PomodoroTimer({ initialCompleted = 0, projects = [], tasks = [], logAction }: PomodoroTimerProps) {
  const [phase, setPhase] = useState<Phase>("work");
  const [timeLeft, setTimeLeft] = useState(DEFAULTS.work);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(initialCompleted);
  const [fullscreen, setFullscreen] = useState(false);
  const [settings, setSettings] = useState<PomodoroSettings>({ ...DEFAULTS });
  const [showSettings, setShowSettings] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [taskId, setTaskId] = useState("");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const persistWorkSession = useCallback(() => {
    if (!logAction) return;
    void logAction({
      minutes: Math.max(1, Math.round(settings.work / 60)),
      projectId: projectId || undefined,
      taskId: taskId || undefined,
      description: "Sessão Pomodoro",
    }).catch(() => {});
  }, [logAction, projectId, taskId, settings.work]);

  const total = settings[phase];
  const progress = total > 0 ? Math.min(100, Math.max(0, ((total - timeLeft) / total) * 100)) : 0;
  const PhaseIcon = PHASE_ICONS[phase];

  // --- Restore persisted state on mount (does NOT restart incorrectly on navigation/refresh) ---
  useEffect(() => {
    const p = readPersisted();
    if (p) {
      const safeSettings: PomodoroSettings = { ...DEFAULTS, ...(p.settings || {}) };
      safeSettings.cyclesBeforeLongBreak = Math.max(1, Math.floor(safeSettings.cyclesBeforeLongBreak || 4));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSettings(safeSettings);
      setCompleted(Math.max(initialCompleted, Math.floor(p.completed || 0)));
      setPhase(p.phase === "shortBreak" || p.phase === "longBreak" ? p.phase : "work");
      if (p.running && p.savedAt) {
        const elapsed = Math.max(0, Math.floor((Date.now() - p.savedAt) / 1000));
        const remaining = p.timeLeft - elapsed;
        if (remaining > 0) {
          setTimeLeft(remaining);
          setRunning(true);
        } else {
          // session finished while away; reset to start of current phase
          setTimeLeft(Math.max(1, safeSettings[p.phase] ?? safeSettings.work));
          setRunning(false);
        }
      } else {
        setTimeLeft(Math.max(0, p.timeLeft ?? safeSettings.work));
        setRunning(false);
      }
    }
    setHydrated(true);
  }, [initialCompleted]);

  // --- Persist state changes ---
  useEffect(() => {
    if (!hydrated) return;
    writePersisted({ phase, timeLeft, running, completed, settings, savedAt: Date.now() });
    try { window.dispatchEvent(new Event("pomodoro-updated")); } catch {}
  }, [hydrated, phase, timeLeft, running, completed, settings]);

  const playSound = useCallback(() => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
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

  // --- Counting logic preserved; cycle length now configurable ---
  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            setRunning(false);
            playSound();
            const cycles = Math.max(1, Math.floor(settings.cyclesBeforeLongBreak || 4));
            if (phase === "work") {
              persistWorkSession();
              const newCompleted = completed + 1;
              setCompleted(newCompleted);
              if (newCompleted % cycles === 0) {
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
  }, [running, phase, completed, settings, playSound, persistWorkSession]);

  function handleStart() {
    if (timeLeft === 0) setTimeLeft(total);
    setRunning(true);
    setFullscreen(true);
  }
  function handlePause() { setRunning(false); }
  function handleResume() { setRunning(true); }
  function handleReset() { setRunning(false); setTimeLeft(total); }
  function handleSkip() {
    setRunning(false);
    const cycles = Math.max(1, Math.floor(settings.cyclesBeforeLongBreak || 4));
    if (phase === "work") {
      const newCompleted = completed + 1;
      setCompleted(newCompleted);
      if (newCompleted % cycles === 0) { setPhase("longBreak"); setTimeLeft(settings.longBreak); }
      else { setPhase("shortBreak"); setTimeLeft(settings.shortBreak); }
    } else { setPhase("work"); setTimeLeft(settings.work); }
  }
  function switchPhase(p: Phase) { setRunning(false); setPhase(p); setTimeLeft(settings[p]); }

  const controls = (
    <div className="flex items-center justify-center gap-2">
      {running ? (
        <Button onClick={handlePause} variant="outline" className="rounded-xl px-6"><Pause className="size-4" /> Pausar</Button>
      ) : (
        <Button onClick={timeLeft === total || timeLeft === 0 ? handleStart : handleResume} className="rounded-xl px-6">
          <Play className="size-4" /> {timeLeft === total || timeLeft === 0 ? "Iniciar" : "Retomar"}
        </Button>
      )}
      <Button variant="ghost" size="icon" className="rounded-xl" onClick={handleReset} aria-label="Reiniciar">
        <RotateCcw className="size-4" />
      </Button>
    </div>
  );

  // --- Fullscreen ---
  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background/95 backdrop-blur-xl">
        <button onClick={() => { setFullscreen(false); setRunning(false); }} className="absolute right-6 top-6 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted" aria-label="Sair da tela cheia">
          <X className="size-6" />
        </button>
        <div className="space-y-8 text-center">
          <div className={cn("inline-flex size-20 items-center justify-center rounded-3xl", PHASE_BG[phase], PHASE_COLORS[phase])}>
            <PhaseIcon className="size-10" />
          </div>
          <div>
            <p className="text-lg font-medium text-muted-foreground">{PHASE_LABELS[phase]}</p>
            <p className={cn("text-8xl font-bold tabular-nums tracking-tight", PHASE_COLORS[phase])}>{fmtClock(timeLeft)}</p>
          </div>
          <div className="mx-auto h-2 w-64 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full transition-all duration-1000 ease-linear", PHASE_BAR[phase])} style={{ width: `${progress}%` }} />
          </div>
          <div className="flex items-center justify-center gap-4">
            {running ? (
              <Button size="lg" variant="outline" className="rounded-xl px-8" onClick={handlePause}><Pause className="size-5" /> Pausar</Button>
            ) : (
              <Button size="lg" className="rounded-xl px-8" onClick={handleResume}><Play className="size-5" /> Continuar</Button>
            )}
            <Button size="lg" variant="ghost" className="rounded-xl" onClick={handleReset}><RotateCcw className="size-5" /></Button>
            <Button size="lg" variant="ghost" className="rounded-xl" onClick={handleSkip}>Pular</Button>
          </div>
          <p className="text-sm text-muted-foreground">{completed} pomodoro{completed !== 1 ? "s" : ""} concluído{completed !== 1 ? "s" : ""}</p>
        </div>
      </div>
    );
  }

  // --- Compact ---
  return (
    <div className="flex flex-col rounded-2xl border border-border/50 bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Timer className="size-4" /></span>
          <h3 className="font-semibold">Pomodoro</h3>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setShowSettings(!showSettings)} className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted" aria-label="Configurações">
            <Settings2 className="size-4" />
          </button>
        </div>
      </div>

      {/* Modes */}
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-lg bg-muted/50 p-1">
        {(["work", "shortBreak", "longBreak"] as Phase[]).map((p) => (
          <button
            key={p}
            onClick={() => switchPhase(p)}
            className={cn(
              "rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
              phase === p ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              phase === p && p === "work" ? "text-primary" : phase === p && p === "shortBreak" ? "text-emerald-600 dark:text-emerald-400" : phase === p && p === "longBreak" ? "text-blue-600 dark:text-blue-400" : ""
            )}
          >
            {PHASE_LABELS[p]}
          </button>
        ))}
      </div>

      {(projects.length > 0 || tasks.length > 0) && (
        <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
          {projects.length > 0 && (
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">Projeto</span>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-8 rounded-md border border-border/70 bg-background px-2 text-xs" aria-label="Projeto do pomodoro">
                <option value="">Sem projeto</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
          {tasks.length > 0 && (
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">Tarefa</span>
              <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className="h-8 rounded-md border border-border/70 bg-background px-2 text-xs" aria-label="Tarefa do pomodoro">
                <option value="">Sem tarefa</option>
                {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      {showSettings && (
        <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Foco (min)</span>
            <Input type="number" min={1} value={settings.work / 60} onChange={(e) => setSettings((s) => ({ ...s, work: Math.max(1, Number(e.target.value)) * 60 }))} className="h-8" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Pausa curta (min)</span>
            <Input type="number" min={1} value={settings.shortBreak / 60} onChange={(e) => setSettings((s) => ({ ...s, shortBreak: Math.max(1, Number(e.target.value)) * 60 }))} className="h-8" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Pausa longa (min)</span>
            <Input type="number" min={1} value={settings.longBreak / 60} onChange={(e) => setSettings((s) => ({ ...s, longBreak: Math.max(1, Number(e.target.value)) * 60 }))} className="h-8" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Ciclos p/ pausa longa</span>
            <Input type="number" min={1} value={settings.cyclesBeforeLongBreak} onChange={(e) => setSettings((s) => ({ ...s, cyclesBeforeLongBreak: Math.max(1, Number(e.target.value)) }))} className="h-8" />
          </label>
        </div>
      )}

      <div className="flex flex-1 flex-col items-center gap-4">
        <div className={cn("inline-flex size-14 items-center justify-center rounded-2xl", PHASE_BG[phase], PHASE_COLORS[phase])}>
          <PhaseIcon className="size-7" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-muted-foreground">{PHASE_LABELS[phase]}</p>
          <p className={cn("text-5xl font-bold tabular-nums tracking-tight", PHASE_COLORS[phase])}>{fmtClock(timeLeft)}</p>
        </div>
        <div className="mx-auto h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full transition-all duration-1000 ease-linear", PHASE_BAR[phase])} style={{ width: `${progress}%` }} />
        </div>
        {controls}
        <p className="text-xs text-muted-foreground">{completed} pomodoro{completed !== 1 ? "s" : ""} concluído{completed !== 1 ? "s" : ""}</p>
      </div>
    </div>
  );
}
