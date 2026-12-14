"use client";

import { useEffect, useState } from "react";

export const DASHBOARD_GREETING_NAME = "Eliatan";

export function greetingFor(hour: number) {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function formatDashboardGreeting(hour: number, name = DASHBOARD_GREETING_NAME) {
  const displayName = name.trim() || DASHBOARD_GREETING_NAME;
  return `${greetingFor(hour)}, ${displayName}`;
}

type DashboardGreetingProps = {
  name?: string;
  fallbackHour: number;
  as?: "h1" | "h2" | "p";
  className?: string;
};

/**
 * Saudação calculada no relógio do navegador para acompanhar o horário local
 * do usuário, independentemente do fuso horário do servidor.
 */
export function DashboardGreeting({
  name = DASHBOARD_GREETING_NAME,
  fallbackHour,
  as: Heading = "h2",
  className,
}: DashboardGreetingProps) {
  const [hour, setHour] = useState(fallbackHour);

  useEffect(() => {
    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    // Defer state updates out of RSC/Flight stream processing; prevents Next
    // Flight `chunk.reason.enqueueModel` crashes on concurrent navigation.
    const applyHour = () => { if (!cancelled) setHour(new Date().getHours()); };
    const scheduleUpdate = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(applyHour);
      } else {
        timeoutId = window.setTimeout(applyHour, 0);
      }
    };

    scheduleUpdate();
    const timer = window.setInterval(scheduleUpdate, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (idleId !== undefined && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <Heading className={className ?? "text-xl font-semibold tracking-tight md:text-2xl"}>
      {formatDashboardGreeting(hour, name)}
    </Heading>
  );
}
