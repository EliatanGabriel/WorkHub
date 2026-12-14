"use client";

import { SectionError } from "@/components/shared/section-error";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title="Não foi possível carregar as configurações" retry={retry} />;
}
