import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sparkles } from "lucide-react";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default function AssistantPage() {
  return (
    <div className="space-y-6">
      <TutorialHint
        id="assistant"
        title="Como usar o Assistente"
        steps={[
          { title: "Interagir", description: "Converse com o assistente para obter ajuda e insights." },
          { title: "Sugestões", description: "O assistente pode sugerir ações e responder perguntas sobre o projeto." },
        ]}
      />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Assistente</h1>
        <p className="text-sm text-muted-foreground">Assistente inteligente do WorkHub.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-5" />
            Assistente WorkHub
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            O assistente está em desenvolvimento. Em breve você poderá interagir com ele aqui.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
