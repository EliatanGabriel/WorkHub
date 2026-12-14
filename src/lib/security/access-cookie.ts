export const ACCESS_COOKIE = "workhub_access";

export async function hashAccessValue(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function expectedAccessToken(password: string) {
  // Sem fallback fixo: usa o segredo configurado ou, na ausência dele, a própria
  // senha como material (conhecer a senha já permite login). Em produção,
  // WORKHUB_ACCESS_COOKIE_SECRET é obrigatório (ver getMissingProductionSecrets).
  const secret = process.env.WORKHUB_ACCESS_COOKIE_SECRET || password;
  return hashAccessValue(`${password}:${secret}`);
}

export function isAccessProtectionEnabled() {
  return Boolean(process.env.WORKHUB_ACCESS_PASSWORD);
}
