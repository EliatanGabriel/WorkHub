"use client";

import { useEffect, useState } from "react";
import { fmtDuration } from "./format";

/**
 * Live elapsed time for the main timer.
 * elapsed = accumulated seconds + (now - startedAt) while running.
 * Ticks every second only while `running`. Does NOT mutate any timer state.
 * SSR-safe: first render shows accumulated time; live value syncs after mount.
 */
export function ElapsedTimer({
  startedAt,
  accumulatedMinutes,
  running,
}: {
  startedAt: string | number | Date;
  accumulatedMinutes: number;
  running: boolean;
}) {
  const startedMs = new Date(startedAt).getTime();
  const accumulatedMs = Math.max(0, (accumulatedMinutes || 0) * 60_000);

  // SSR + first client render agree on accumulated time (no Date.now during render).
  const [seconds, setSeconds] = useState<number>(Math.floor(accumulatedMs / 1000));

  useEffect(() => {
    const compute = () => {
      const base = accumulatedMs + (running ? Math.max(0, Date.now() - startedMs) : 0);
      return Math.floor(base / 1000);
    };

    if (!running) {
      // sync to accumulated when not running
      const id = setTimeout(() => setSeconds(compute()), 0);
      return () => clearTimeout(id);
    }

    // sync once after mount/prop change, then tick
    const sync = setTimeout(() => setSeconds(compute()), 0);
    const id = setInterval(() => setSeconds(compute()), 1000);
    return () => { clearTimeout(sync); clearInterval(id); };
  }, [running, startedMs, accumulatedMs]);

  return (
    <span className="tabular-nums" aria-live="off">
      {fmtDuration(seconds)}
    </span>
  );
}
