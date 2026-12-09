import { listPersonalCategories, listPersonalTasks } from "@/modules/personal/service";
import { PersonalTasks } from "@/components/personal/personal-tasks";

export default async function PersonalTasksPage() {
  const [tasks, categories] = await Promise.all([listPersonalTasks(), listPersonalCategories()]);
  return <PersonalTasks tasks={tasks} categories={categories} />;
}
