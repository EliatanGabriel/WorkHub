"use client";

import { GrowthGoals } from "@/components/growth/growth-goals";
import { listGrowthGoals, listGrowthProjects } from "@/modules/growth/service";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

function PersonalGrowthGoalsPage() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? undefined;

  const [goals, setGoals] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    listGrowthGoals().then(setGoals);
    listGrowthProjects().then(setProjects);
  }, []);

  const projectIds = projects.map((p) => p.id);

  let filtered = goals;
  if (q) {
    const normalized = q.trim().toLowerCase();
    filtered = filtered.filter((g) =>
      g.title.toLowerCase().includes(normalized) || (g.description && g.description.toLowerCase().includes(normalized))
    );
  }

  return <GrowthGoals goals={filtered} projects={projectIds} />;
}

export default PersonalGrowthGoalsPage;