"use client";

import { SectionError } from "@/components/shared/section-error";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return <SectionError title="Não foi possível carregar a caixa de entrada" retry={retry} />;
}
