"use client";

import { useEffect, useState } from "react";

function greetingFor(hour: number) {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

/**
 * Saudação calculada no relógio do navegador para acompanhar o horário local
 * do usuário, independentemente do fuso horário do servidor.
 */
export function DashboardGreeting({ name, fallbackHour }: { name?: string; fallbackHour: number }) {
  const [greeting, setGreeting] = useState(() => greetingFor(fallbackHour));

  useEffect(() => {
    const update = () => setGreeting(greetingFor(new Date().getHours()));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const suffix = name && name !== "WorkHub" ? `, ${name}` : "";

  return <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{greeting}{suffix}</h2>;
}
