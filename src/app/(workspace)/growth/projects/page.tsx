import { GrowthProjects } from "@/components/growth/growth-projects";
import { listGrowthGoals, listGrowthProjects } from "@/modules/growth/service";

export default async function PersonalGrowthProjectsPage() {
  const [projects, goals] = await Promise.all([listGrowthProjects(), listGrowthGoals()]);
  return <GrowthProjects projects={projects} goals={goals} />;
}