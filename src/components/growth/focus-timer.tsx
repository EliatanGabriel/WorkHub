"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createGrowthStudySessionAction } from "@/modules/growth/actions";
import { todayKey } from "@/modules/personal/service";

type Subject = { id: string; name: string };
type Phase = "focus" | "short" | "long";
type Mode = "pomodoro" | "custom";

const STORAGE_KEY = "workhub:growth-focus:v1";

function formatSeconds(total: number) {
  const safe = Math.max(0, Math.floor(total));
  const m = String(Math.floor(safe / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function FocusTimer({ subjects }: { subjects: Subject[] }) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [mode, setMode] = useState<Mode>("pomodoro");
  const [phase, setPhase] = useState<Phase>("focus");
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [customMinutes, setCustomMinutes] = useState(45);
  const [remaining, setRemaining] = useState(25 * 60);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [completedFocus, setCompletedFocus] = useState(0);
  const [message, setMessage] = useState("");
  const [restored, setRestored] = useState(false);

  const durationSeconds = useMemo(() => {
    if (mode === "custom") return Math.max(1, customMinutes) * 60;
    if (phase === "focus") return focusMinutes * 60;
    if (phase === "short") return 5 * 60;
    return 15 * 60;
  }, [customMinutes, focusMinutes, mode, phase]);

  useEffect(() => {
    let disposed = false;
    const restore = () => {
      if (disposed) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.subjectId) setSubjectId(saved.subjectId);
          if (saved.mode === "pomodoro" || saved.mode === "custom") setMode(saved.mode);
          if (saved.phase === "focus" || saved.phase === "short" || saved.phase === "long") setPhase(saved.phase);
          if (Number.isFinite(saved.focusMinutes)) setFocusMinutes(Math.max(1, Math.min(120, Number(saved.focusMinutes))));
          if (Number.isFinite(saved.customMinutes)) setCustomMinutes(Math.max(1, Math.min(240, Number(saved.customMinutes))));
          if (Number.isFinite(saved.completedFocus)) setCompletedFocus(Math.max(0, Number(saved.completedFocus)));
          if (typeof saved.note === "string") setNote(saved.note);
          if (typeof saved.endAt === "number") {
            const left = Math.max(0, Math.ceil((saved.endAt - Date.now()) / 1000));
            if (left > 0) { setEndAt(saved.endAt); setRemaining(left); }
            else setRemaining(durationSeconds);
          } else if (Number.isFinite(saved.remaining)) setRemaining(Number(saved.remaining));
        }
      } catch { /* ignore malformed local state */ }
      setRestored(true);
    };
    queueMicrotask(restore);
    return () => { disposed = true; };
    // restore once; durationSeconds intentionally uses initial render values
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restored) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ subjectId, mode, phase, focusMinutes, customMinutes, completedFocus, note, endAt, remaining }));
    } catch { /* ignore storage failures */ }
  }, [completedFocus, customMinutes, endAt, focusMinutes, mode, note, phase, remaining, restored, subjectId]);

  useEffect(() => {
    if (!restored || endAt !== null) return;
    const id = window.setTimeout(() => setRemaining(durationSeconds), 0);
    return () => window.clearTimeout(id);
  }, [durationSeconds, endAt, restored]);

  async function recordFocus() {
    if (!subjectId) return;
    const fd = new FormData();
    fd.set("subjectId", subjectId);
    fd.set("durationMinutes", String(Math.max(1, Math.round((mode === "custom" ? customMinutes : focusMinutes)))));
    fd.set("date", todayKey());
    fd.set("notes", `[Foco] ${note.trim() || "Sessão de foco"}`);
    await createGrowthStudySessionAction(fd);
    setMessage("Sessão de foco registrada em Desenvolvimento pessoal.");
  }

  function finishPhase() {
    setEndAt(null);
    if (mode === "custom") {
      setPhase("focus");
      setRemaining(durationSeconds);
      void recordFocus();
      setMessage("Sessão concluída e registrada.");
      return;
    }
    if (phase === "focus") {
      const nextCompleted = completedFocus + 1;
      setCompletedFocus(nextCompleted);
      setPhase(nextCompleted % 4 === 0 ? "long" : "short");
      void recordFocus();
      setMessage("Foco concluído e registrado. Inicie o intervalo.");
    } else {
      setPhase("focus");
      setMessage("Intervalo concluído.");
    }
  }

  useEffect(() => {
    if (!restored || endAt === null) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) finishPhase();
    };
    const id = window.setInterval(tick, 250);
    tick();
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endAt, restored]);

  function start() {
    if (!subjectId && phase === "focus") { setMessage("Crie ou selecione uma disciplina/tema antes de iniciar."); return; }
    const seconds = remaining > 0 && remaining < durationSeconds ? remaining : durationSeconds;
    setMessage("");
    setEndAt(Date.now() + seconds * 1000);
  }
  function pause() {
    if (endAt !== null) { const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); setRemaining(left); }
    setEndAt(null);
  }
  function reset() { setEndAt(null); setRemaining(durationSeconds); setMessage(""); }

  const running = endAt !== null;
  const progress = durationSeconds ? Math.round(((durationSeconds - remaining) / durationSeconds) * 100) : 0;

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold">Sessão de foco</h2><p className="text-xs text-muted-foreground">O cronômetro sobrevive à navegação entre páginas.</p></div>
        <div className="flex gap-1 rounded-lg border p-1">
          <Button type="button" size="sm" variant={mode === "pomodoro" ? "default" : "ghost"} onClick={() => { setMode("pomodoro"); setPhase("focus"); }}>Pomodoro</Button>
          <Button type="button" size="sm" variant={mode === "custom" ? "default" : "ghost"} onClick={() => { setMode("custom"); setPhase("focus"); }}>Personalizado</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm"><span>Disciplina / tema</span><select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3 text-sm"><option value="">Sem disciplina</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        {mode === "pomodoro" ? (
          <label className="space-y-1 text-sm"><span>Minutos de foco</span><Input type="number" min={1} max={120} value={focusMinutes} onChange={(e) => setFocusMinutes(Math.max(1, Math.min(120, Number(e.target.value) || 1)))} /></label>
        ) : (
          <label className="space-y-1 text-sm"><span>Minutos</span><Input type="number" min={1} max={240} value={customMinutes} onChange={(e) => setCustomMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))} /></label>
        )}
        <div className="rounded-lg bg-muted/40 p-2 text-xs text-muted-foreground">Fase: <strong className="text-foreground">{phase === "focus" ? "Foco" : phase === "short" ? "Intervalo curto" : "Intervalo longo"}</strong><div>Ciclos concluídos: {completedFocus}</div></div>
      </div>

      <div className="py-4 text-center"><p className="font-mono text-6xl font-semibold tracking-tight tabular-nums">{formatSeconds(remaining)}</p><div className="mx-auto mt-3 h-2 max-w-md overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, progress)}%` }} /></div></div>

      <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota opcional para registrar na sessão" rows={2} maxLength={1000} />

      <div className="flex flex-wrap gap-2">
        {!running ? <Button type="button" onClick={start}>Iniciar</Button> : <Button type="button" onClick={pause} variant="outline">Pausar</Button>}
        <Button type="button" variant="outline" onClick={reset}>Reiniciar</Button>
        <Button type="button" variant="ghost" onClick={() => { setEndAt(null); setRemaining(0); finishPhase(); }}>Encerrar sessão</Button>
      </div>
      {message && <p className="text-sm text-emerald-600">{message}</p>}
    </section>
  );
}
