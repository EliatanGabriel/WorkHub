import Link from "next/link";
import { FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFound() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
        <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <FileSearch className="size-5" />
        </div>
        <div className="space-y-1">
          <p className="text-base font-semibold">Página não encontrada</p>
          <p className="text-sm text-muted-foreground">O endereço acessado não existe ou o registro foi removido.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" render={<Link href="/dashboard" />}>Ir para o dashboard</Button>
          <Button size="sm" variant="outline" render={<Link href="/projects" />}>Ver projetos</Button>
        </div>
      </CardContent>
    </Card>
  );
}
