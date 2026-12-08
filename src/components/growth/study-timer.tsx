"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createGrowthStudySessionAction } from "@/modules/growth/actions";
import { todayKey } from "@/modules/personal/service";

type Status = "idle" | "running" | "paused" | "finished";
function fmt(seconds: number) { const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60); const s = seconds % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`; }

export function StudyTimer({ subjects }: { subjects: { id: string; name: string }[] }) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? ""); const [status, setStatus] = useState<Status>("idle"); const [elapsedSeconds, setElapsedSeconds] = useState(0); const [notes, setNotes] = useState(""); const startedAtRef = useRef<number | null>(null); const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const selectedSubjectId = subjectId || subjects[0]?.id || "";
  function clear() { if (intervalRef.current) clearInterval(intervalRef.current); intervalRef.current = null; }
  function start() { if (!selectedSubjectId || status === "running") return; startedAtRef.current = Date.now() - elapsedSeconds * 1000; setStatus("running"); clear(); intervalRef.current = setInterval(() => { if (startedAtRef.current) setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000)); }, 250); }
  function pause() { if (status !== "running") return; if (startedAtRef.current) setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000)); clear(); startedAtRef.current = null; setStatus("paused"); }
  async function finish() { const finalElapsed = startedAtRef.current && status === "running" ? Math.floor((Date.now() - startedAtRef.current) / 1000) : elapsedSeconds; clear(); startedAtRef.current = null; setElapsedSeconds(finalElapsed); if (finalElapsed < 1 || !selectedSubjectId) { setStatus("idle"); return; } const fd = new FormData(); fd.set("subjectId", selectedSubjectId); fd.set("date", todayKey()); fd.set("durationMinutes", String(Math.max(1, Math.round(finalElapsed / 60)))); fd.set("notes", notes); await createGrowthStudySessionAction(fd); setStatus("finished"); }
  function reset() { clear(); startedAtRef.current = null; setElapsedSeconds(0); setStatus("idle"); setNotes(""); }
  useEffect(() => () => clear(), []);
  return <section className="rounded-xl border bg-card p-4"><h2 className="mb-3 font-semibold">Temporizador de estudos</h2><div className="flex flex-wrap items-end gap-3"><label className="min-w-48 flex-1 space-y-1"><span className="text-sm">Disciplina</span><select value={selectedSubjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={status === "running" || status === "paused"} className="h-9 w-full rounded-md border bg-background px-3 text-sm">{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><p className="rounded-lg bg-muted px-4 py-2 font-mono text-2xl tabular-nums">{fmt(elapsedSeconds)}</p><div className="flex flex-wrap gap-2">{status !== "running" ? <Button type="button" onClick={status === "paused" ? () => start() : start} disabled={!selectedSubjectId || status === "finished"}>{status === "paused" ? "Retomar" : "Iniciar"}</Button> : <Button type="button" variant="outline" onClick={pause}>Pausar</Button>}<Button type="button" variant="outline" onClick={() => void finish()} disabled={!elapsedSeconds || status === "finished"}>Finalizar</Button><Button type="button" variant="ghost" onClick={reset}>Reiniciar</Button></div></div><label className="mt-3 block space-y-1"><span className="text-xs">Notas da sessão</span><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="O que foi estudado" /></label><p className="mt-2 text-xs text-muted-foreground">{status === "finished" ? "Sessão registrada com duração real e histórico persistido." : `Duração registrada ao finalizar: ${Math.max(1, Math.round(elapsedSeconds / 60))} min.`}</p></section>;
}
