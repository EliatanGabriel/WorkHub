import { PersonalNotes } from "@/components/personal/personal-notes";
import { listPersonalNotes } from "@/modules/personal/service";
import { useSearchParams, useEffect } from "react";
import { useState } from "react";

function PersonalNotesPage() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? undefined;
  const sp = {
    q,
    category: searchParams.get("category"),
    favorites: searchParams.get("favorites") === "true",
    archived: searchParams.get("archived") === "true",
  };

  const [notes, setNotes] = useState<any[]>([]);

  useEffect(() => {
    listPersonalNotes(sp).then(setNotes);
  }, [sp]);

  return <PersonalNotes notes={notes} pathname={window.location.pathname} />;
}

export default PersonalNotesPage;