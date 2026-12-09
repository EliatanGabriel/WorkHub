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
  as?: "h1" | "h2";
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
    const update = () => setHour(new Date().getHours());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <Heading className={className ?? "text-xl font-semibold tracking-tight md:text-2xl"}>
      {formatDashboardGreeting(hour, name)}
    </Heading>
  );
}
