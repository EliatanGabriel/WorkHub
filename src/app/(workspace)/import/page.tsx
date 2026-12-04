import { Upload } from "lucide-react";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { ImportWizard } from "@/components/import/import-wizard";

export default function ImportPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <TutorialHint
        id="import"
        title="Como importar dados"
        steps={[
          { title: "Prepare o JSON", description: "Use o formato { type, data } com projetos ou demandas." },
          { title: "Valide", description: "Rode o dry-run para ver o que será criado, duplicado ou ignorado." },
          { title: "Importe", description: "Só depois do preview confirme a importação." },
        ]}
      />
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Upload className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Importar dados</h1>
        </div>
        <p className="text-sm text-muted-foreground">Importe projetos e demandas em lote com validação e pré-visualização antes de gravar.</p>
      </header>
      <ImportWizard />
    </div>
  );
}
