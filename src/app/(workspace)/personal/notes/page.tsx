"use client";

import { PersonalNotes } from "@/components/personal/personal-notes";
import { listPersonalNotes } from "@/modules/personal/service";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

function PersonalNotesPage() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? undefined;
  const category = searchParams.get("category"); // can be string | null
  const sp = {
    q,
    category: category ?? undefined, // convert null to undefined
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