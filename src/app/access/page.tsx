import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { ACCESS_COOKIE, ACCESS_COOKIE_MAX_AGE_SECONDS, verifyAccessPassword, signAccessToken, hasAccess } from "@/lib/security/access";
import { sanitizeNextPath } from "@/lib/security/access-core";
import { RATE_LIMIT_POLICIES, getTrustedClientIp, maskIp, reserveRateLimit, releaseRateLimit } from "@/lib/security/rate-limit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function formatRetryAfter(ms: number) {
  const sec = Math.max(1, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.ceil(sec / 60);
  return `${min}min`;
}

function accessErrorMessage(error: string | undefined, retryAfter: string | undefined) {
  if (error === "config") return "Proteção não configurada. Defina WORKHUB_ACCESS_PASSWORD.";
  if (error === "2") {
    const ms = Number(retryAfter);
    if (Number.isFinite(ms) && ms > 0) return `Muitas tentativas. Tente novamente em ${formatRetryAfter(ms)}.`;
    return "Muitas tentativas. Tente novamente mais tarde.";
  }
  if (error === "unavailable") return "Proteção temporariamente indisponível. Tente novamente mais tarde.";
  if (error) return "Senha inválida.";
  return null;
}

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; retry?: string }> }) {
  const sp = await searchParams;
  if (await hasAccess()) redirect(sanitizeNextPath(sp.next));

  async function submit(formData: FormData) {
    "use server";
    const h = await headers();
    const next = sanitizeNextPath(String(formData.get("next") ?? "/dashboard"));
    const policy = RATE_LIMIT_POLICIES.accessLogin;
    const clientIp = getTrustedClientIp(h);
    const password = String(formData.get("password") ?? "");

    // In production, do not use a shared unknown bucket. Fail closed with temporary unavailable.
    if (process.env.NODE_ENV === "production" && !clientIp.trusted) {
      console.warn(JSON.stringify({ event: "access_login_ip_untrusted", reason: clientIp.reason }));
      redirect(`/access?error=unavailable&next=${encodeURIComponent(next)}`);
    }

    const ipKey = clientIp.ip ?? "local-dev";
    const key = `access:${ipKey}`;
    const reservationId = crypto.randomUUID();

    const reserved = await reserveRateLimit(key, policy, reservationId);
    if (!reserved.ok) {
      const err = reserved.source === "fallback" && policy.failMode === "closed" ? "unavailable" : "2";
      console.warn(JSON.stringify({ event: "access_login_rate_limited", ip: maskIp(clientIp.ip), retryAfterMs: reserved.retryAfterMs, source: reserved.source }));
      redirect(`/access?error=${err}&retry=${reserved.retryAfterMs}&next=${encodeURIComponent(next)}`);
    }

    if (!verifyAccessPassword(password)) {
      console.warn(JSON.stringify({ event: "access_login_failed", ip: maskIp(clientIp.ip), remaining: reserved.remaining, reservation: "consumed" }));
      redirect(`/access?error=1&next=${encodeURIComponent(next)}`);
    }

    // Correct password: release reservation atomically before issuing cookie.
    const release = await releaseRateLimit(key, policy, reservationId);
    if (!release.released) {
      // Do not silently ignore: if release fails, deny login to avoid counter drift/inconsistency.
      console.error(JSON.stringify({ event: "access_login_release_failed", ip: maskIp(clientIp.ip), reason: release.reason }));
      redirect(`/access?error=unavailable&next=${encodeURIComponent(next)}`);
    }

    const c = await cookies();
    c.set(ACCESS_COOKIE, await signAccessToken(password), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ACCESS_COOKIE_MAX_AGE_SECONDS });
    redirect(next);
  }

  const message = accessErrorMessage(sp.error, sp.retry);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader><CardTitle>Acesso ao WorkHub</CardTitle></CardHeader>
        <CardContent>
          <form action={submit} className="space-y-3">
            <input type="hidden" name="next" value={sp.next || "/dashboard"} />
            <Input name="password" type="password" placeholder="Senha de acesso" required aria-label="Senha de acesso" />
            {message ? <p className="text-sm text-destructive">{message}</p> : null}
            <Button type="submit" className="w-full">Entrar</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
