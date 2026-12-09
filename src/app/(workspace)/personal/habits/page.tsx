import { PersonalHabits } from "@/components/personal/personal-habits";
import { addDaysKey, listPersonalHabits, todayKey } from "@/modules/personal/service";

export default async function PersonalHabitsPage() {
  const key = todayKey();
  const habits = await listPersonalHabits(key);
  const week = Array.from({ length: 7 }, (_, i) => addDaysKey(key, i - 6));
  const month = Array.from({ length: 30 }, (_, i) => addDaysKey(key, i - 29));

  return <PersonalHabits habits={habits} week={week} month={month} dateKey={key} />;
}
