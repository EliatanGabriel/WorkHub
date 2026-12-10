import { GrowthGoals } from "@/components/growth/growth-goals";
import { listGrowthGoals, listGrowthProjects } from "@/modules/growth/service";

export default async function PersonalGrowthGoalsPage() {
  const [goals, projects] = await Promise.all([listGrowthGoals(), listGrowthProjects()]);
  const projectIds = projects.map((p) => p.id);
  return <GrowthGoals goals={goals} projects={projectIds} />;
}