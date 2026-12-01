import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default function ActivityPage() {
  return (
    <div className="space-y-6">
      <TutorialHint
        id="activity"
        title="Como usar Atividades"
        steps={[
          { title: "Visualizar", description: "Acompanhe o histórico de ações realizadas no sistema." },
          { title: "Filtrar", description: "Filtre por tipo de ação ou entidade para encontrar eventos específicos." },
        ]}
      />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Atividades</h1>
        <p className="text-sm text-muted-foreground">Histórico recente de ações no WorkHub.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="size-5" />
            Registro de atividades
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Nenhuma atividade registrada ainda. As ações realizadas no sistema aparecerão aqui.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
