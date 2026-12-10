import { PersonalNotes } from "@/components/personal/personal-notes";
import { listPersonalNoteCategories, listPersonalNotes } from "@/modules/personal/service";

type Note = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  favorite: boolean;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export default async function PersonalNotesPage() {
  const [active, archived, knownCategories] = await Promise.all([
    listPersonalNotes(),
    listPersonalNotes({ archived: true }),
    listPersonalNoteCategories(),
  ]);

  const notes: Note[] = [
    ...(active as Note[]),
    ...(archived as Note[]),
  ];
  const categories = (knownCategories as string[]) ?? [];

  return <PersonalNotes notes={notes} categories={categories} />;
}