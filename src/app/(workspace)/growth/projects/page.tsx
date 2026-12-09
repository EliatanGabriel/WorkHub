"use client";

import { GrowthProjects } from "@/components/growth/growth-projects";
import { listGrowthGoals, listGrowthProjects } from "@/modules/growth/service";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

function PersonalGrowthProjectsPage() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? undefined;
  const category = searchParams.get("category") ?? undefined;

  const [projects, setProjects] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);

  useEffect(() => {
    listGrowthProjects().then(setProjects);
    listGrowthGoals().then(setGoals);
  }, []);

  let filtered = projects;
  if (q) {
    const normalized = q.trim().toLowerCase();
    filtered = filtered.filter((p) =>
      p.name.toLowerCase().includes(normalized) || (p.description && p.description.toLowerCase().includes(normalized))
    );
  }
  if (category) {
    filtered = filtered.filter((p) => p.category === category);
  }

  return <GrowthProjects projects={filtered} goals={goals} />;
}

export default PersonalGrowthProjectsPage;