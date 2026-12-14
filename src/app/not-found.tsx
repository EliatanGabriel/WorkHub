import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6 text-center shadow-sm">
        <div className="space-y-1">
          <p className="text-base font-semibold">Página não encontrada</p>
          <p className="text-sm text-muted-foreground">O endereço acessado não existe ou o registro foi removido.</p>
        </div>
        <Link href="/dashboard" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
          Ir para o dashboard
        </Link>
      </div>
    </main>
  );
}
