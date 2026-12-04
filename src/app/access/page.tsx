import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LockKeyhole } from "lucide-react";

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const enabled = Boolean(process.env.WORKHUB_ACCESS_PASSWORD);
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><LockKeyhole className="size-6" /></div>
          <CardTitle className="mt-2">Acesso ao WorkHub</CardTitle>
          <CardDescription>{enabled ? "Informe a senha de acesso para continuar." : "A proteção por senha não está configurada neste ambiente."}</CardDescription>
        </CardHeader>
        <CardContent>
          {enabled ? (
            <form action="/api/access/login" method="post" className="space-y-3">
              <input type="hidden" name="next" value={target} />
              <div className="space-y-1">
                <label htmlFor="password" className="text-sm font-medium">Senha</label>
                <Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus aria-describedby={error ? "access-error" : undefined} />
              </div>
              {error && <p id="access-error" role="alert" className="text-sm text-destructive">Senha incorreta. Tente novamente.</p>}
              <Button type="submit" className="w-full">Entrar</Button>
            </form>
          ) : (
            <Button className="w-full" render={<a href="/dashboard" />}>Ir para o dashboard</Button>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
